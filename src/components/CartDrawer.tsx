import React, { useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_PRODUCT_WEIGHT_GRAMS, formatWeight } from '../data/weight';
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  CreditCard,
  Info,
  Loader2,
  Lock,
  Minus,
  Plus,
  ShoppingBag,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { printReceipt } from '../lib/printReceipt';
import {
  CONFIG,
  CartItem,
  DELIVERY_ZONES,
  NIGERIAN_STATES,
  OrderRecord,
  calculatePaystackFee,
  formatNaira,
  getProductAvailableStock,
  getProductById,
  isProductSoldOut,
  isValidNigerianPhone,
  resolveDeliveryZoneForAddress,
  resolveProductUnitPrice,
} from '../data/store';
import { trackBeginCheckout, trackPurchase } from '../data/analytics';
import { ProductImage } from './BrandMark';

declare global {
  interface Window {
    FlutterwaveCheckout?: (options: {
      public_key: string;
      tx_ref: string;
      amount: number;
      currency: string;
      payment_options: string;
      customer: { email: string; name: string; phonenumber: string };
      customizations: { title: string; description: string };
      meta?: Record<string, unknown>;
      callback: (response: {
        status: string;
        transaction_id?: number | string;
        tx_ref?: string;
      }) => void;
      onclose: () => void;
    }) => void;
    closePaymentModal?: () => void;
  }
}

function closeFlutterwaveModal(): void {
  if (typeof window === 'undefined') return;
  if (typeof window.closePaymentModal === 'function') {
    window.closePaymentModal();
    return;
  }
  // Fallback when the script exposes no close function: remove Flutterwave's fixed overlay.
  document.querySelectorAll<HTMLIFrameElement>('iframe').forEach((frame) => {
    if (!frame.src.includes('flutterwave')) return;
    let el: HTMLElement | null = frame;
    while (el && el !== document.body && getComputedStyle(el).position !== 'fixed') {
      el = el.parentElement;
    }
    (el && el !== document.body ? el : frame).remove();
  });
}

// The payment has already gone through when this runs, so network failures and server
// errors are retried. A business rejection (for example a total mismatch) is not retried.
async function confirmWithRetry<T extends { ok: boolean; status?: number; isServerError?: boolean }>(
  run: () => Promise<T>
): Promise<T> {
  let result = await run();
  const retryable = (r: T) =>
    !r.ok && (r.status === 0 || r.status === 408 || !!r.isServerError);
  for (const delayMs of [2000, 4000, 8000]) {
    if (!retryable(result)) break;
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    result = await run();
  }
  return result;
}

function loadFlutterwaveInlineScript(): Promise<void> {
  if (typeof window !== 'undefined' && window.FlutterwaveCheckout) {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const existing = document.getElementById('flutterwave-inline-js') as HTMLScriptElement | null;
    if (existing) {
      if (window.FlutterwaveCheckout) {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('load_failed')), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.id = 'flutterwave-inline-js';
    script.src = 'https://checkout.flutterwave.com/v3.js';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove();
      reject(new Error('load_failed'));
    };
    document.head.appendChild(script);
  });
}

export type DrawerView = 'cart' | 'checkout' | 'paystack-modal' | 'success';

interface PendingCheckoutDraft {
  reference: string;
  email: string;
  recipientName: string;
  addressText: string;
  totalNaira: number;
  payload: {
    reference: string;
    items: Array<{ productId: string; variant: string; variantId?: string; quantity: number }>;
    customerName: string;
    email: string;
    phone: string;
    recipientName: string;
    recipientPhone: string;
    deliveryType: 'pickup' | 'delivery';
    addressFields: {
      street: string;
      landmark: string;
      city: string;
      state: string;
    };
    note: string;
    discountCode?: string;
  };
}

interface CartDrawerProps {
  isOpen: boolean;
  cart: CartItem[];
  currentHash: string;
  onClose: () => void;
  onUpdateQty: (
    productId: string,
    variant: string,
    delta: number,
    variantId?: string
  ) => void;
  onRemoveItem: (productId: string, variant: string, variantId?: string) => void;
  onClearCart: () => void;
  onNavigate: (hash: string) => void;
}

type CheckoutQuote = {
  valid: boolean;
  subtotalNaira: number;
  discountNaira: number;
  deliveryFeeNaira: number;
  deliveryDiscountNaira: number;
  paystackFeeNaira: number;
  totalNaira: number;
  deliveryZone?: string;
  deliveryWeightGrams?: number;
};

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  cart,
  currentHash,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onNavigate,
}) => {
  const {
    user,
    products,
    storeSettings,
    isOnline,
    refreshCatalog,
    addOrUpdateAddress,
    validatePromoCode,
    validateCheckout,
    verifyCheckoutOrder,
    recordAbandonedTransaction,
    recordFailedTransaction,
    setReturnToHash,
    setGuestPrefill,
  } = useAuth();

  const [view, setView] = useState<DrawerView>('cart');
  const [customerName, setCustomerName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');

  // Logged-in address radio option: 'home' | 'pickup' | 'new' | `saved:${id}`
  const [selectedAddressChoice, setSelectedAddressChoice] = useState<string>('new');

  // Guest delivery mode: 'delivery' | 'pickup'
  const [guestDeliveryType, setGuestDeliveryType] = useState<'delivery' | 'pickup'>(
    'delivery'
  );

  // Inline / New address fields (used by guest delivery or logged-in 'new' choice)
  const [newLabel, setNewLabel] = useState('Home');
  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [street, setStreet] = useState('');
  const [landmark, setLandmark] = useState('');
  const [city, setCity] = useState('Abeokuta');
  const [stateName, setStateName] = useState('Ogun');
  const [saveNewAddress, setSaveNewAddress] = useState(true);

  const [note, setNote] = useState('');
  const [showPromoBox, setShowPromoBox] = useState(false);
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<{
    code: string;
    discountNaira: number;
    freeDelivery: boolean;
    deliveryDiscountNaira: number;
    label: string;
  } | null>(null);
  const [promoError, setPromoError] = useState('');
  const [applyingPromo, setApplyingPromo] = useState(false);
  const [showFeeInfo, setShowFeeInfo] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Field refs to focus the first invalid field on submit
  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const recNameRef = useRef<HTMLInputElement>(null);
  const recPhoneRef = useRef<HTMLInputElement>(null);
  const streetRef = useRef<HTMLInputElement>(null);
  const cityRef = useRef<HTMLInputElement>(null);

  // Flutterwave checkout channel & loading state
  const [pendingDraft, setPendingDraft] = useState<PendingCheckoutDraft | null>(null);
  const [payChannel, setPayChannel] = useState<'Card' | 'Bank Transfer' | 'USSD'>(
    'Card'
  );
  const [openingPaystack, setOpeningPaystack] = useState(false);
  const [processingPay, setProcessingPay] = useState(false);
  const [paystackLoadError, setPaystackLoadError] = useState(false);
  const [soldOutConflict, setSoldOutConflict] = useState(false);
  const [completedOrder, setCompletedOrder] = useState<OrderRecord | null>(null);
  const [lastCheckoutAddress, setLastCheckoutAddress] = useState<{
    street: string;
    landmark: string;
    city: string;
    state: string;
  } | null>(null);

  // Prefill customer details & default address choice when user logs in or opens drawer
  useEffect(() => {
    if (user) {
      setCustomerName(user.fullName);
      setEmail(user.email);
      setPhone(user.phone);
      setRecipientName(user.fullName);
      setRecipientPhone(user.phone);

      const defaultAddr =
        user.addresses.find((a) => a.isDefault) ?? user.addresses[0];
      if (defaultAddr) {
        setSelectedAddressChoice(`saved:${defaultAddr.id}`);
      } else if (user.homeAddress?.street && user.homeAddress?.city) {
        setSelectedAddressChoice('home');
      } else {
        setSelectedAddressChoice('new');
      }
    }
  }, [user, isOpen]);

  // Lock background page scroll while drawer is open & close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleEsc);
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen && view === 'success' && cart.length > 0) {
      setView('cart');
    }
  }, [isOpen, cart.length, view]);

  const detailedItems = useMemo(() => {
    return cart
      .map((item) => {
        const product = getProductById(item.productId, products);
        if (!product) {
          return {
            ...item,
            product: null as unknown as NonNullable<ReturnType<typeof getProductById>>,
            unitPriceNaira: 0,
            lineTotalNaira: 0,
            availableStock: 0,
            soldOut: true,
            overStock: false,
            missingProduct: true,
          };
        }
        const unitPriceNaira = resolveProductUnitPrice(
          product,
          item.variantId || item.variant
        );
        const availableStock = getProductAvailableStock(
          product,
          item.variantId || item.variant
        );
        const soldOut = isProductSoldOut(product) || availableStock <= 0;
        const overStock = !soldOut && item.quantity > availableStock;
        return {
          ...item,
          product,
          unitPriceNaira,
          lineTotalNaira: unitPriceNaira * item.quantity,
          availableStock,
          soldOut,
          overStock,
          missingProduct: false,
        };
      });
  }, [cart, products]);

  const hasUnavailableItems = useMemo(
    () => detailedItems.some((d) => d.missingProduct || d.soldOut || d.overStock),
    [detailedItems]
  );

  const subtotalNaira = useMemo(
    () => detailedItems.reduce((sum, item) => sum + item.lineTotalNaira, 0),
    [detailedItems]
  );

  // Compute active delivery zone & fee dynamically from selected address
  const activeDeliveryZone = useMemo(() => {
    if (user) {
      if (selectedAddressChoice === 'pickup') {
        return DELIVERY_ZONES[0];
      }
      if (selectedAddressChoice === 'home' && user.homeAddress) {
        return resolveDeliveryZoneForAddress(
          user.homeAddress.city,
          user.homeAddress.state
        );
      }
      if (selectedAddressChoice.startsWith('saved:')) {
        const id = selectedAddressChoice.slice('saved:'.length);
        const saved = user.addresses.find((a) => a.id === id);
        if (saved) {
          return resolveDeliveryZoneForAddress(saved.city, saved.state);
        }
      }
      return resolveDeliveryZoneForAddress(city, stateName);
    }

    if (guestDeliveryType === 'pickup') {
      return DELIVERY_ZONES[0];
    }
    return resolveDeliveryZoneForAddress(city, stateName);
  }, [user, selectedAddressChoice, guestDeliveryType, city, stateName]);

  const localDiscountNaira = useMemo(() => {
    if (!appliedPromo || detailedItems.length === 0) return 0;
    return Math.min(subtotalNaira, appliedPromo.discountNaira);
  }, [appliedPromo, detailedItems.length, subtotalNaira]);

  const baseDeliveryFeeNaira =
    detailedItems.length > 0 ? activeDeliveryZone.feeNaira : 0;
  const localDeliveryFeeNaira = appliedPromo?.freeDelivery
    ? Math.max(
        0,
        baseDeliveryFeeNaira -
          (appliedPromo.deliveryDiscountNaira || baseDeliveryFeeNaira)
      )
    : baseDeliveryFeeNaira;
  const discountedSubtotal = Math.max(0, subtotalNaira - localDiscountNaira);
  const localBaseOrderNaira = discountedSubtotal + localDeliveryFeeNaira;
  const localPaystackFeeNaira =
    detailedItems.length > 0
      ? calculatePaystackFee(localBaseOrderNaira, storeSettings || undefined)
      : 0;
  const localTotalNaira = localBaseOrderNaira + localPaystackFeeNaira;

  // ---- Server quote -------------------------------------------------------
  // The backend prices delivery from the admin's shipping rules and weights, so the cart asks it
  // for the same numbers checkout uses. The local estimate above is only a fallback while a quote
  // is loading or when the address is still incomplete.
  const previewDelivery = useMemo((): {
    type: 'pickup' | 'delivery';
    address: { street: string; landmark: string; city: string; state: string };
  } => {
    const empty = { street: '', landmark: '', city: '', state: '' };
    if (user) {
      if (selectedAddressChoice === 'pickup') return { type: 'pickup', address: empty };
      if (selectedAddressChoice === 'home' && user.homeAddress) {
        return { type: 'delivery', address: { ...user.homeAddress } };
      }
      if (selectedAddressChoice.startsWith('saved:')) {
        const id = selectedAddressChoice.slice('saved:'.length);
        const saved = user.addresses.find((a) => a.id === id);
        if (saved) {
          return {
            type: 'delivery',
            address: { street: saved.street, landmark: saved.landmark, city: saved.city, state: saved.state },
          };
        }
      }
      return { type: 'delivery', address: { street, landmark, city, state: stateName } };
    }
    if (guestDeliveryType === 'pickup') return { type: 'pickup', address: empty };
    return { type: 'delivery', address: { street, landmark, city, state: stateName } };
  }, [user, selectedAddressChoice, guestDeliveryType, street, landmark, city, stateName]);

  // Lines whose product has not loaded (for example right after a reload) are left out of
  // server calls. They stay visible in the cart as "No longer available".
  const quoteItems = useMemo(
    () =>
      detailedItems
        .filter((d) => !d.missingProduct)
        .map((d) => ({
          productId: d.product.id,
          variant: d.variant,
          variantId: d.variantId,
          quantity: d.quantity,
        })),
    [detailedItems]
  );

  const quoteKey = useMemo(
    () =>
      JSON.stringify({
        items: quoteItems,
        type: previewDelivery.type,
        address: previewDelivery.address,
        promo: appliedPromo?.code ?? null,
      }),
    [quoteItems, previewDelivery, appliedPromo?.code]
  );

  const [serverQuote, setServerQuote] = useState<{ key: string; data: CheckoutQuote } | null>(null);
  const [quoteError, setQuoteError] = useState('');

  useEffect(() => {
    if (quoteItems.length === 0) {
      setServerQuote(null);
      setQuoteError('');
      return;
    }
    // A delivery address needs at least a street before the server can price it.
    if (previewDelivery.type === 'delivery' && !previewDelivery.address.street.trim()) {
      setServerQuote(null);
      setQuoteError('');
      return;
    }
    let active = true;
    const key = quoteKey;
    const timer = window.setTimeout(async () => {
      const res = await validateCheckout({
        items: quoteItems,
        deliveryType: previewDelivery.type,
        addressFields: previewDelivery.address,
        discountCode: appliedPromo?.code,
        email: email.trim() || undefined,
      });
      if (!active) return;
      if (res.ok && res.data) {
        setServerQuote({ key, data: res.data as CheckoutQuote });
        setQuoteError('');
      } else {
        setServerQuote(null);
        setQuoteError(res.error || 'We cannot price this order right now.');
      }
    }, 350);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
    // The key captures everything that changes the price.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quoteKey]);

  const quote = serverQuote && serverQuote.key === quoteKey ? serverQuote.data : null;
  const discountNaira = quote ? quote.discountNaira : localDiscountNaira;
  const deliveryFeeNaira = quote
    ? Math.max(0, quote.deliveryFeeNaira - quote.deliveryDiscountNaira)
    : localDeliveryFeeNaira;
  const paystackFeeNaira = quote ? quote.paystackFeeNaira : localPaystackFeeNaira;
  const totalNaira = quote ? quote.totalNaira : localTotalNaira;
  const localWeightGrams = detailedItems.reduce(
    (sum, d) => sum + (d.product?.weightGrams ?? DEFAULT_PRODUCT_WEIGHT_GRAMS) * d.quantity,
    0
  );
  const totalWeightGrams = quote?.deliveryWeightGrams ?? localWeightGrams;

  useEffect(() => {
    if (!appliedPromo) return;
    if (subtotalNaira <= 0) {
      setAppliedPromo(null);
      return;
    }
    let cancelled = false;
    void validatePromoCode(
      appliedPromo.code,
      subtotalNaira,
      baseDeliveryFeeNaira,
      email.trim()
    ).then((res) => {
      if (cancelled) return;
      if (res.ok && res.code && typeof res.discountNaira === 'number') {
        setAppliedPromo({
          code: res.code,
          discountNaira: res.discountNaira,
          freeDelivery: Boolean(res.freeDelivery),
          deliveryDiscountNaira: Number(res.deliveryDiscountNaira || 0),
          label: res.label || '',
        });
      } else {
        setAppliedPromo(null);
        setPromoError(res.error || 'Promo code no longer applies to this subtotal.');
      }
    });
    return () => {
      cancelled = true;
    };
  }, [subtotalNaira, baseDeliveryFeeNaira, email, appliedPromo?.code, validatePromoCode]);

  if (!isOpen) return null;

  const hasHomeAddress = Boolean(
    user?.homeAddress?.street && user?.homeAddress?.city
  );

  const clearFieldError = (field: string) => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleApplyPromo = async () => {
    const code = promoInput.trim();
    if (!code) {
      setPromoError('Enter a discount code.');
      return;
    }
    setApplyingPromo(true);
    setPromoError('');
    const res = await validatePromoCode(
      code,
      subtotalNaira,
      baseDeliveryFeeNaira,
      email.trim()
    );
    setApplyingPromo(false);
    if (!res.ok || !res.code || typeof res.discountNaira !== 'number') {
      setPromoError(res.error || 'Invalid or expired discount code.');
      return;
    }
    setAppliedPromo({
      code: res.code,
      discountNaira: res.discountNaira,
      freeDelivery: Boolean(res.freeDelivery),
      deliveryDiscountNaira: Number(res.deliveryDiscountNaira || 0),
      label: res.label || '',
    });
    setPromoInput('');
  };

  const handleRemoveUnavailableItems = () => {
    for (const d of detailedItems) {
      if (d.missingProduct || d.soldOut || d.overStock) {
        onRemoveItem(d.productId, d.variant, d.variantId);
      }
    }
    setSoldOutConflict(false);
    setErrorMsg('');
  };

  const handleOpenCheckoutView = () => {
    setErrorMsg('');
    setPaystackLoadError(false);
    setSoldOutConflict(false);
    trackBeginCheckout({
      valueNaira: totalNaira,
      items: detailedItems
        .filter((d) => !d.missingProduct)
        .map((d) => ({
          id: d.product.id,
          name: d.product.name,
          priceNaira: d.unitPriceNaira,
          quantity: d.quantity,
        })),
    });
    setView('checkout');
  };

  const handleProceedToPaystack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (openingPaystack || processingPay) return;

    if (!isOnline) {
      setErrorMsg("You're offline. Your cart is saved.");
      return;
    }

    setPaystackLoadError(false);
    setSoldOutConflict(false);

    if (detailedItems.length === 0) {
      setErrorMsg('Your cart is empty. Find something pretty.');
      return;
    }
    if (hasUnavailableItems) {
      setSoldOutConflict(true);
      const firstBad = detailedItems.find((d) => d.missingProduct || d.soldOut);
      setErrorMsg(
        firstBad?.product?.name
          ? `${firstBad.product.name} just sold out. Remove it to continue.`
          : 'Please remove or adjust unavailable items in your cart.'
      );
      return;
    }

    const errors: Record<string, string> = {};
    let firstInvalidRef: React.RefObject<HTMLInputElement | null> | null = null;
    const markInvalid = (
      field: string,
      message: string,
      ref?: React.RefObject<HTMLInputElement | null>
    ) => {
      if (!errors[field]) {
        errors[field] = message;
        if (!firstInvalidRef && ref) firstInvalidRef = ref;
      }
    };

    if (!customerName.trim()) {
      markInvalid('customerName', 'Enter your full name.', nameRef);
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      markInvalid(
        'email',
        'Enter a valid email address for your Flutterwave receipt.',
        emailRef
      );
    }
    if (!phone.trim() || !isValidNigerianPhone(phone.trim())) {
      markInvalid(
        'phone',
        'Enter an 11-digit phone number starting with 0',
        phoneRef
      );
    }

    let finalRecipientName = customerName.trim();
    let finalRecipientPhone = phone.trim();
    let finalDeliveryType: 'pickup' | 'delivery' = 'delivery';
    let finalAddressFields = {
      street: '',
      landmark: '',
      city: 'Abeokuta',
      state: 'Ogun',
    };
    let finalAddressText = 'Studio Pickup (Ibara / Oke-Ilewo, Abeokuta)';
    let stagedAddressForGuest: {
      street: string;
      landmark: string;
      city: string;
      state: string;
    } | null = null;

    if (user) {
      if (selectedAddressChoice === 'pickup') {
        finalDeliveryType = 'pickup';
      } else if (selectedAddressChoice === 'home' && user.homeAddress) {
        finalDeliveryType = 'delivery';
        finalAddressFields = { ...user.homeAddress };
        finalAddressText = `${user.homeAddress.street}${
          user.homeAddress.landmark ? `, ${user.homeAddress.landmark}` : ''
        }, ${user.homeAddress.city}, ${user.homeAddress.state}`;
      } else if (selectedAddressChoice.startsWith('saved:')) {
        const id = selectedAddressChoice.slice('saved:'.length);
        const saved = user.addresses.find((a) => a.id === id);
        if (!saved) {
          setErrorMsg('Please select a valid delivery address.');
          return;
        }
        finalDeliveryType = 'delivery';
        finalRecipientName = saved.recipientName;
        finalRecipientPhone = saved.recipientPhone;
        finalAddressFields = {
          street: saved.street,
          landmark: saved.landmark,
          city: saved.city,
          state: saved.state,
        };
        finalAddressText = `${saved.street}${
          saved.landmark ? `, ${saved.landmark}` : ''
        }, ${saved.city}, ${saved.state}`;
      } else if (selectedAddressChoice === 'new') {
        if (!recipientName.trim()) {
          markInvalid('recipientName', 'Enter the recipient name.', recNameRef);
        }
        if (
          !recipientPhone.trim() ||
          !isValidNigerianPhone(recipientPhone.trim())
        ) {
          markInvalid(
            'recipientPhone',
            'Enter an 11-digit phone number starting with 0',
            recPhoneRef
          );
        }
        if (!street.trim()) {
          markInvalid('street', 'Enter your street address.', streetRef);
        }
        if (!city.trim()) {
          markInvalid('city', 'Enter your city or town.', cityRef);
        }
        if (Object.keys(errors).length === 0) {
          finalDeliveryType = 'delivery';
          finalRecipientName = recipientName.trim();
          finalRecipientPhone = recipientPhone.trim();
          finalAddressFields = {
            street: street.trim(),
            landmark: landmark.trim(),
            city: city.trim(),
            state: stateName,
          };
          finalAddressText = `${street.trim()}${
            landmark.trim() ? `, ${landmark.trim()}` : ''
          }, ${city.trim()}, ${stateName}`;

          if (saveNewAddress && user.addresses.length < 10) {
            void addOrUpdateAddress({
              label: newLabel.trim() || 'Delivery',
              recipientName: finalRecipientName,
              recipientPhone: finalRecipientPhone,
              street: street.trim(),
              landmark: landmark.trim(),
              city: city.trim(),
              state: stateName,
              isDefault: user.addresses.length === 0,
            });
          }
        }
      }
    } else if (guestDeliveryType === 'pickup') {
      finalDeliveryType = 'pickup';
    } else {
      if (!street.trim()) {
        markInvalid('street', 'Enter your street address.', streetRef);
      }
      if (!city.trim()) {
        markInvalid('city', 'Enter your city or town.', cityRef);
      }
      if (Object.keys(errors).length === 0) {
        finalDeliveryType = 'delivery';
        finalAddressFields = {
          street: street.trim(),
          landmark: landmark.trim(),
          city: city.trim(),
          state: stateName,
        };
        finalAddressText = `${street.trim()}${
          landmark.trim() ? `, ${landmark.trim()}` : ''
        }, ${city.trim()}, ${stateName}`;
        stagedAddressForGuest = finalAddressFields;
      }
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setErrorMsg('');
      const target = firstInvalidRef as React.RefObject<HTMLInputElement | null> | null;
      target?.current?.focus();
      return;
    }

    setFieldErrors({});
    setErrorMsg('');
    setLastCheckoutAddress(stagedAddressForGuest);

    const reference = `BAMS-${Date.now().toString(36).toUpperCase()}-${Math.floor(
      100 + Math.random() * 900
    )}`;

    const checkoutPayload = {
      reference,
      items: detailedItems
        .filter((d) => !d.missingProduct)
        .map((d) => ({
          productId: d.product.id,
          variant: d.variant,
          variantId: d.variantId,
          quantity: d.quantity,
        })),
      customerName: customerName.trim(),
      email: email.trim(),
      phone: phone.trim(),
      recipientName: finalRecipientName,
      recipientPhone: finalRecipientPhone,
      deliveryType: finalDeliveryType,
      addressFields: finalAddressFields,
      note: note.trim(),
      discountCode: appliedPromo?.code,
    };

    // Reserve stock & validate server totals/discount before launching Flutterwave (10.2 & 10.6)
    setOpeningPaystack(true);
    const valRes = await validateCheckout({
      reference,
      items: checkoutPayload.items,
      deliveryType: finalDeliveryType,
      addressFields: finalAddressFields,
      discountCode: appliedPromo?.code,
      email: checkoutPayload.email,
    });
    if (!valRes.ok || !valRes.data) {
      setOpeningPaystack(false);
      if (valRes.status === 409) {
        setSoldOutConflict(true);
      }
      setErrorMsg(valRes.error || 'Some items in your cart are unavailable.');
      void refreshCatalog();
      return;
    }

    const verifiedTotalNaira = valRes.data.totalNaira;
    const verifiedDeliveryFeeNaira = valRes.data.deliveryFeeNaira;
    const verifiedDiscountNaira = valRes.data.discountNaira;
    const verifiedPaystackFeeNaira = valRes.data.paystackFeeNaira;

    const itemsSummary = detailedItems
      .filter((i) => !i.missingProduct)
      .map((i) => `${i.quantity}x ${i.product.name} (${i.variant})`)
      .join(', ');

    const paymentMetadata = {
      brand: CONFIG.brandName,
      order_summary: itemsSummary,
      delivery_zone: activeDeliveryZone.name,
      customer_name: customerName.trim(),
      recipient_name: finalRecipientName,
      recipient_phone: finalRecipientPhone,
      delivery_address: finalAddressText,
      delivery_note: note.trim() || 'None',
      subtotal_ngn: valRes.data.subtotalNaira,
      discount_ngn: verifiedDiscountNaira,
      discount_code: appliedPromo?.code || '',
      delivery_fee_ngn: verifiedDeliveryFeeNaira,
      processing_fee_ngn: verifiedPaystackFeeNaira,
      custom_fields: [
        {
          display_name: 'Customer Name',
          variable_name: 'customer_name',
          value: customerName.trim(),
        },
        {
          display_name: 'Phone',
          variable_name: 'phone',
          value: finalRecipientPhone,
        },
        {
          display_name: 'Delivery Option',
          variable_name: 'delivery_option',
          value: activeDeliveryZone.name,
        },
        {
          display_name: 'Delivery Address',
          variable_name: 'delivery_address',
          value: finalAddressText,
        },
        {
          display_name: 'Note',
          variable_name: 'delivery_note',
          value: note.trim() || 'None',
        },
        {
          display_name: 'Order Items',
          variable_name: 'order_items',
          value: itemsSummary,
        },
      ],
    };

    const publicKey = CONFIG.flutterwavePublicKey;
    if (publicKey && publicKey.startsWith('FLWPUBK')) {
      try {
        await loadFlutterwaveInlineScript();
      } catch {
        setOpeningPaystack(false);
        setPaystackLoadError(true);
        setErrorMsg(
          'Payments could not load. Check your connection and refresh the page.'
        );
        return;
      }

      if (!window.FlutterwaveCheckout) {
        setOpeningPaystack(false);
        setPaystackLoadError(true);
        setErrorMsg(
          'Payments could not load. Check your connection and refresh the page.'
        );
        return;
      }

      // Flutterwave can report a payment through the callback and then close the popup.
      // `settled` stops a completed payment from also being recorded as abandoned.
      let settled = false;
      try {
        window.FlutterwaveCheckout({
          public_key: publicKey,
          tx_ref: checkoutPayload.reference,
          amount: verifiedTotalNaira,
          currency: 'NGN',
          payment_options: 'card,banktransfer,ussd',
          customer: {
            email: checkoutPayload.email,
            name: customerName.trim(),
            phonenumber: finalRecipientPhone,
          },
          customizations: {
            title: CONFIG.brandName,
            description: `Order from ${CONFIG.brandName}`,
          },
          meta: paymentMetadata,
          callback: (response) => {
            settled = true;
            setOpeningPaystack(false);
            setProcessingPay(true);
            // Flutterwave may draw its success screen a moment after this callback, so retry.
            closeFlutterwaveModal();
            window.setTimeout(closeFlutterwaveModal, 800);
            window.setTimeout(closeFlutterwaveModal, 2000);
            const reference = response.tx_ref || checkoutPayload.reference;
            const transactionId = response.transaction_id
              ? String(response.transaction_id)
              : '';
            // The server confirms the payment with Flutterwave before it creates the order.
            void confirmWithRetry(() =>
              verifyCheckoutOrder({
                ...checkoutPayload,
                reference,
                transactionId,
                payChannel: 'Card',
              })
            ).then((res) => {
              setProcessingPay(false);
              if (!res.ok || !res.order) {
                void recordFailedTransaction({
                  reference,
                  email: checkoutPayload.email,
                  amountNaira: verifiedTotalNaira,
                  reason: res.error || 'Verification failed',
                });
                setErrorMsg(
                  res.error ?? 'Flutterwave payment could not be verified.'
                );
                return;
              }
              trackPurchase({
                orderNumber: res.order.orderNumber,
                totalNaira: res.order.totalNaira,
                deliveryFeeNaira: res.order.deliveryFeeNaira,
                items: res.order.items.map((i) => ({
                  id: i.productId,
                  name: i.name,
                  priceNaira: i.unitPriceNaira,
                  quantity: i.quantity,
                })),
              });
              setCompletedOrder(res.order);
              onClearCart();
              setView('success');
            });
          },
          onclose: () => {
            if (settled) return;
            setOpeningPaystack(false);
            void recordAbandonedTransaction({
              reference: checkoutPayload.reference,
              email: checkoutPayload.email,
              amountNaira: verifiedTotalNaira,
            });
            setErrorMsg('Payment not completed. Your cart is still saved.');
          },
        });
      } catch {
        setOpeningPaystack(false);
        void recordFailedTransaction({
          reference: checkoutPayload.reference,
          email: checkoutPayload.email,
          amountNaira: verifiedTotalNaira,
          reason: 'Failed to launch Flutterwave checkout',
        });
        setErrorMsg('Could not open Flutterwave checkout. Please try again.');
      }
      return;
    }

    setOpeningPaystack(false);
    setPendingDraft({
      reference,
      email: checkoutPayload.email,
      recipientName: finalRecipientName,
      addressText: finalAddressText,
      totalNaira: verifiedTotalNaira,
      payload: checkoutPayload,
    });
    setView('paystack-modal');
  };

  const handleConfirmPreviewPayment = async () => {
    if (!pendingDraft) return;
    if (!isOnline) {
      setErrorMsg("You're offline. Your cart is saved.");
      return;
    }
    setErrorMsg('');
    setProcessingPay(true);
    // No Flutterwave transaction exists on this path, so the server refuses it.
    const res = await verifyCheckoutOrder({
      ...pendingDraft.payload,
      reference: pendingDraft.reference,
      transactionId: '',
      payChannel,
    });
    setProcessingPay(false);
    if (!res.ok || !res.order) {
      void recordFailedTransaction({
        reference: pendingDraft.reference,
        email: pendingDraft.email,
        amountNaira: pendingDraft.totalNaira,
        reason: res.error || 'Checkout verification failed',
      });
      setErrorMsg(`Error: ${res.error ?? 'Could not complete order.'}`);
      return;
    }
    trackPurchase({
      orderNumber: res.order.orderNumber,
      totalNaira: res.order.totalNaira,
      deliveryFeeNaira: res.order.deliveryFeeNaira,
      items: res.order.items.map((i) => ({
        id: i.productId,
        name: i.name,
        priceNaira: i.unitPriceNaira,
        quantity: i.quantity,
      })),
    });
    setCompletedOrder(res.order);
    onClearCart();
    setView('success');
  };

  const handleCreateAccountFromSuccess = () => {
    if (!completedOrder) return;
    setGuestPrefill({
      fullName: completedOrder.customerName,
      email: completedOrder.email,
      phone: completedOrder.phone,
      ...(lastCheckoutAddress ?? {}),
    });
    setView('cart');
    onClose();
    onNavigate('#/register');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping cart and Flutterwave checkout"
    >
      <div
        className="fixed inset-0 bg-[#3A1626]/40 backdrop-blur-[1px] transition-opacity duration-[250ms]"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside className="relative z-10 w-full sm:w-[420px] h-full bg-[#FFF6F9] border-l border-[#F5C3D3] flex flex-col transition-transform duration-[250ms] ease-out">
        {/* Drawer Header */}
        <div className="px-5 py-4 border-b border-[#F5C3D3] bg-[#FCE7EE] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            {view === 'paystack-modal' && (
              <button
                type="button"
                onClick={() => setView('checkout')}
                aria-label="Back to checkout details"
                className="w-9 h-9 rounded-full flex items-center justify-center text-[#3A1626] hover:text-[#D13069] hover:bg-[#FFF6F9] cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <h2 className="font-display text-xl font-bold text-[#3A1626]">
              {view === 'cart' &&
                `Your Cart (${detailedItems.reduce((s, i) => s + i.quantity, 0)})`}
              {view === 'checkout' && 'Checkout Details'}
              {view === 'paystack-modal' && 'Flutterwave Checkout'}
              {view === 'success' && 'Payment Received'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close cart drawer"
            className="w-10 h-10 rounded-full flex items-center justify-center text-[#3A1626] hover:text-[#D13069] hover:bg-[#FFF6F9] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5">
          {/* VIEW 1: CART */}
          {view === 'cart' && (
            <>
              {detailedItems.length === 0 ? (
                <div className="py-16 text-center space-y-5">
                  <ShoppingBag
                    className="w-10 h-10 text-[#D13069] mx-auto"
                    aria-hidden="true"
                  />
                  <div className="space-y-1.5">
                    <p className="font-display text-2xl font-semibold text-[#3A1626]">
                      Your cart is empty. Find something pretty.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onNavigate('#/shop');
                    }}
                    className="inline-flex items-center justify-center px-7 py-3 min-h-[48px] rounded-full bg-[#D13069] hover:bg-[#9C1F4C] text-white text-sm font-medium transition-colors cursor-pointer"
                  >
                    Browse the shop
                  </button>
                </div>
              ) : (
                <ul className="divide-y divide-[#F5C3D3]">
                  {detailedItems.map((item) => (
                    <li
                      key={`${item.productId}-${item.variantId || item.variant}`}
                      className="py-4 flex gap-4"
                    >
                      <div className="w-20 h-20 rounded-xl overflow-hidden border border-[#F5C3D3] bg-[#FCE7EE] shrink-0">
                        <ProductImage
                          src={item.product?.image || ''}
                          alt={item.product?.name || 'Item'}
                          titleFallback={item.product?.name || 'Item'}
                          className={item.soldOut ? 'opacity-60 grayscale-[20%]' : ''}
                        />
                      </div>

                      <div className="flex-1 min-w-0 flex flex-col justify-between">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <a
                              href={`#/product/${item.productId}`}
                              onClick={(e) => {
                                e.preventDefault();
                                onClose();
                                onNavigate(`#/product/${item.productId}`);
                              }}
                              className="font-display text-base font-semibold text-[#3A1626] hover:text-[#D13069] block leading-snug"
                            >
                              {item.product?.name || 'Unavailable item'}
                            </a>
                            <p className="text-xs text-[#7C5666] mt-0.5">
                              {item.variant}
                            </p>
                            {item.soldOut || item.missingProduct ? (
                              <p className="text-xs font-medium text-[#9C1F4C] mt-1">
                                No longer available
                              </p>
                            ) : item.overStock ? (
                              <p className="text-xs font-medium text-[#9C1F4C] mt-1">
                                Only {item.availableStock} left — reduce quantity
                              </p>
                            ) : null}
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              onRemoveItem(item.productId, item.variant, item.variantId)
                            }
                            aria-label={`Remove ${item.product?.name || 'item'}`}
                            className="p-1.5 text-[#7C5666] hover:text-[#9C1F4C] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="flex items-center justify-between gap-3 pt-2">
                          <div className="inline-flex items-center border border-[#F5C3D3] rounded-lg bg-[#FCE7EE]">
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateQty(item.productId, item.variant, -1, item.variantId)
                              }
                              aria-label={`Decrease quantity of ${item.product?.name || 'item'}`}
                              className="w-8 h-8 flex items-center justify-center text-[#3A1626] hover:text-[#D13069] cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-7 text-center text-xs font-medium tabular-nums text-[#3A1626]">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              disabled={item.soldOut || item.quantity >= item.availableStock}
                              onClick={() =>
                                onUpdateQty(item.productId, item.variant, 1, item.variantId)
                              }
                              aria-label={`Increase quantity of ${item.product?.name || 'item'}`}
                              className="w-8 h-8 flex items-center justify-center text-[#3A1626] hover:text-[#D13069] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <span className="font-display text-base font-bold text-[#D13069] tabular-nums">
                            {formatNaira(item.lineTotalNaira)}
                          </span>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}

          {/* VIEW 2: CHECKOUT DETAILS */}
          {view === 'checkout' && (
            <form
              id="checkout-form"
              onSubmit={handleProceedToPaystack}
              className="space-y-4"
              noValidate
            >
              <button
                type="button"
                onClick={() => {
                  setFieldErrors({});
                  setErrorMsg('');
                  setView('cart');
                }}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#D13069] hover:text-[#9C1F4C] hover:underline cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>Back to cart</span>
              </button>

              {!user && (
                <p className="text-xs text-[#7C5666] bg-[#FCE7EE] border border-[#F5C3D3] rounded-xl p-3">
                  Have an account?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setReturnToHash(currentHash || '#/');
                      onClose();
                      onNavigate('#/login');
                    }}
                    className="text-[#D13069] hover:text-[#9C1F4C] font-medium underline cursor-pointer"
                  >
                    Log in to fill this in
                  </button>
                  , or continue below as a guest.
                </p>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="flex items-start gap-2 p-3 rounded-xl bg-[#FCE7EE] border border-[#9C1F4C]/30 text-sm text-[#9C1F4C] font-medium"
                >
                  <AlertCircle
                    className="w-4 h-4 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="co-name"
                  className="block text-sm font-medium text-[#3A1626] mb-1.5"
                >
                  Full name
                </label>
                <input
                  ref={nameRef}
                  id="co-name"
                  type="text"
                  autoComplete="name"
                  required
                  value={customerName}
                  onChange={(e) => {
                    setCustomerName(e.target.value);
                    clearFieldError('customerName');
                  }}
                  placeholder="e.g. Aisha Ogunleye"
                  aria-invalid={Boolean(fieldErrors.customerName)}
                  className={`w-full px-3.5 py-2.5 min-h-[48px] rounded-xl bg-[#FFF6F9] border-[1.5px] text-[#3A1626] focus:border-[#D13069] focus:outline-none ${
                    fieldErrors.customerName ? 'border-[#9C1F4C]' : 'border-[#F5C3D3]'
                  }`}
                />
                {fieldErrors.customerName && (
                  <p className="text-xs text-[#9C1F4C] mt-1">
                    {fieldErrors.customerName}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="co-email"
                    className="block text-sm font-medium text-[#3A1626] mb-1.5"
                  >
                    Email
                  </label>
                  <input
                    ref={emailRef}
                    id="co-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      clearFieldError('email');
                    }}
                    placeholder="you@example.com"
                    aria-invalid={Boolean(fieldErrors.email)}
                    className={`w-full px-3.5 py-2.5 min-h-[48px] rounded-xl bg-[#FFF6F9] border-[1.5px] text-[#3A1626] focus:border-[#D13069] focus:outline-none ${
                      fieldErrors.email ? 'border-[#9C1F4C]' : 'border-[#F5C3D3]'
                    }`}
                  />
                  {fieldErrors.email && (
                    <p className="text-xs text-[#9C1F4C] mt-1">
                      {fieldErrors.email}
                    </p>
                  )}
                </div>
                <div>
                  <label
                    htmlFor="co-phone"
                    className="block text-sm font-medium text-[#3A1626] mb-1.5"
                  >
                    Phone
                  </label>
                  <input
                    ref={phoneRef}
                    id="co-phone"
                    type="tel"
                    autoComplete="tel"
                    required
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      clearFieldError('phone');
                    }}
                    placeholder="0803 123 4567"
                    aria-invalid={Boolean(fieldErrors.phone)}
                    className={`w-full px-3.5 py-2.5 min-h-[48px] rounded-xl bg-[#FFF6F9] border-[1.5px] text-[#3A1626] focus:border-[#D13069] focus:outline-none ${
                      fieldErrors.phone ? 'border-[#9C1F4C]' : 'border-[#F5C3D3]'
                    }`}
                  />
                  {fieldErrors.phone && (
                    <p className="text-xs text-[#9C1F4C] mt-1">
                      {fieldErrors.phone}
                    </p>
                  )}
                </div>
              </div>

              {/* Logged-in Radio Address Selector */}
              {user ? (
                <div className="space-y-2.5 pt-1">
                  <span className="block text-sm font-medium text-[#3A1626]">
                    Delivery option
                  </span>

                  <div className="space-y-2">
                    {hasHomeAddress && user.homeAddress && (
                      <label className="flex items-start gap-2.5 p-3 rounded-xl border-[1.5px] border-[#F5C3D3] bg-[#FFF6F9] cursor-pointer">
                        <input
                          type="radio"
                          name="delivery-choice"
                          checked={selectedAddressChoice === 'home'}
                          onChange={() => setSelectedAddressChoice('home')}
                          className="mt-1 accent-[#D13069]"
                        />
                        <div className="text-sm">
                          <span className="font-medium text-[#3A1626]">
                            Deliver to my home address
                          </span>
                          <p className="text-xs text-[#7C5666]">
                            {user.homeAddress.street}, {user.homeAddress.city},{' '}
                            {user.homeAddress.state}
                          </p>
                        </div>
                      </label>
                    )}

                    {user.addresses.map((addr) => (
                      <label
                        key={addr.id}
                        className="flex items-start gap-2.5 p-3 rounded-xl border-[1.5px] border-[#F5C3D3] bg-[#FFF6F9] cursor-pointer"
                      >
                        <input
                          type="radio"
                          name="delivery-choice"
                          checked={selectedAddressChoice === `saved:${addr.id}`}
                          onChange={() =>
                            setSelectedAddressChoice(`saved:${addr.id}`)
                          }
                          className="mt-1 accent-[#D13069]"
                        />
                        <div className="text-sm">
                          <span className="font-medium text-[#3A1626]">
                            {addr.label}
                            {addr.isDefault ? ' (Default)' : ''} —{' '}
                            {addr.recipientName}
                          </span>
                          <p className="text-xs text-[#7C5666]">
                            {addr.street}, {addr.city}, {addr.state} ·{' '}
                            {addr.recipientPhone}
                          </p>
                        </div>
                      </label>
                    ))}

                    <label className="flex items-start gap-2.5 p-3 rounded-xl border-[1.5px] border-[#F5C3D3] bg-[#FFF6F9] cursor-pointer">
                      <input
                        type="radio"
                        name="delivery-choice"
                        checked={selectedAddressChoice === 'pickup'}
                        onChange={() => setSelectedAddressChoice('pickup')}
                        className="mt-1 accent-[#D13069]"
                      />
                      <div className="text-sm">
                        <span className="font-medium text-[#3A1626]">
                          Abeokuta Studio Pickup (Free)
                        </span>
                        <p className="text-xs text-[#7C5666]">
                          Ibara / Oke-Ilewo, Abeokuta · No address needed
                        </p>
                      </div>
                    </label>

                    <label className="flex items-start gap-2.5 p-3 rounded-xl border-[1.5px] border-[#F5C3D3] bg-[#FFF6F9] cursor-pointer">
                      <input
                        type="radio"
                        name="delivery-choice"
                        checked={selectedAddressChoice === 'new'}
                        onChange={() => setSelectedAddressChoice('new')}
                        className="mt-1 accent-[#D13069]"
                      />
                      <span className="text-sm font-medium text-[#3A1626]">
                        Add a new address
                      </span>
                    </label>
                  </div>

                  {selectedAddressChoice === 'new' && (
                    <div className="p-4 rounded-xl bg-[#FCE7EE]/55 border border-[#F5C3D3] space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label
                            htmlFor="co-new-label"
                            className="block text-xs font-medium text-[#3A1626] mb-1"
                          >
                            Label (e.g. Work, Hostel)
                          </label>
                          <input
                            id="co-new-label"
                            type="text"
                            value={newLabel}
                            onChange={(e) => setNewLabel(e.target.value)}
                            className="w-full px-3.5 py-2.5 min-h-[48px] rounded-xl bg-[#FFF6F9] border-[1.5px] border-[#F5C3D3] text-sm text-[#3A1626] focus:border-[#D13069] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="co-new-rec-name"
                            className="block text-xs font-medium text-[#3A1626] mb-1"
                          >
                            Recipient name
                          </label>
                          <input
                            ref={recNameRef}
                            id="co-new-rec-name"
                            type="text"
                            value={recipientName}
                            onChange={(e) => {
                              setRecipientName(e.target.value);
                              clearFieldError('recipientName');
                            }}
                            aria-invalid={Boolean(fieldErrors.recipientName)}
                            className={`w-full px-3.5 py-2.5 min-h-[48px] rounded-xl bg-[#FFF6F9] border-[1.5px] text-sm text-[#3A1626] focus:border-[#D13069] focus:outline-none ${
                              fieldErrors.recipientName
                                ? 'border-[#9C1F4C]'
                                : 'border-[#F5C3D3]'
                            }`}
                          />
                          {fieldErrors.recipientName && (
                            <p className="text-xs text-[#9C1F4C] mt-1">
                              {fieldErrors.recipientName}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label
                            htmlFor="co-new-rec-phone"
                            className="block text-xs font-medium text-[#3A1626] mb-1"
                          >
                            Recipient phone
                          </label>
                          <input
                            ref={recPhoneRef}
                            id="co-new-rec-phone"
                            type="tel"
                            value={recipientPhone}
                            onChange={(e) => {
                              setRecipientPhone(e.target.value);
                              clearFieldError('recipientPhone');
                            }}
                            aria-invalid={Boolean(fieldErrors.recipientPhone)}
                            className={`w-full px-3.5 py-2.5 min-h-[48px] rounded-xl bg-[#FFF6F9] border-[1.5px] text-sm text-[#3A1626] focus:border-[#D13069] focus:outline-none ${
                              fieldErrors.recipientPhone
                                ? 'border-[#9C1F4C]'
                                : 'border-[#F5C3D3]'
                            }`}
                          />
                          {fieldErrors.recipientPhone && (
                            <p className="text-xs text-[#9C1F4C] mt-1">
                              {fieldErrors.recipientPhone}
                            </p>
                          )}
                        </div>
                        <div>
                          <label
                            htmlFor="co-new-state"
                            className="block text-xs font-medium text-[#3A1626] mb-1"
                          >
                            State
                          </label>
                          <select
                            id="co-new-state"
                            value={stateName}
                            onChange={(e) => setStateName(e.target.value)}
                            className="w-full px-3.5 py-2.5 min-h-[48px] rounded-xl bg-[#FFF6F9] border-[1.5px] border-[#F5C3D3] text-sm text-[#3A1626] focus:border-[#D13069] focus:outline-none"
                          >
                            {NIGERIAN_STATES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="co-new-street"
                          className="block text-xs font-medium text-[#3A1626] mb-1"
                        >
                          Address
                        </label>
                        <input
                          ref={streetRef}
                          id="co-new-street"
                          type="text"
                          value={street}
                          onChange={(e) => {
                            setStreet(e.target.value);
                            clearFieldError('street');
                          }}
                          placeholder="House number and street"
                          aria-invalid={Boolean(fieldErrors.street)}
                          className={`w-full px-3.5 py-2.5 min-h-[48px] rounded-xl bg-[#FFF6F9] border-[1.5px] text-sm text-[#3A1626] focus:border-[#D13069] focus:outline-none ${
                            fieldErrors.street
                              ? 'border-[#9C1F4C]'
                              : 'border-[#F5C3D3]'
                          }`}
                        />
                        {fieldErrors.street && (
                          <p className="text-xs text-[#9C1F4C] mt-1">
                            {fieldErrors.street}
                          </p>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label
                            htmlFor="co-new-landmark"
                            className="block text-xs font-medium text-[#3A1626] mb-1"
                          >
                            Landmark (optional)
                          </label>
                          <input
                            id="co-new-landmark"
                            type="text"
                            value={landmark}
                            onChange={(e) => setLandmark(e.target.value)}
                            className="w-full px-3.5 py-2.5 min-h-[48px] rounded-xl bg-[#FFF6F9] border-[1.5px] border-[#F5C3D3] text-sm text-[#3A1626] focus:border-[#D13069] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="co-new-city"
                            className="block text-xs font-medium text-[#3A1626] mb-1"
                          >
                            City or town
                          </label>
                          <input
                            ref={cityRef}
                            id="co-new-city"
                            type="text"
                            value={city}
                            onChange={(e) => {
                              setCity(e.target.value);
                              clearFieldError('city');
                            }}
                            placeholder="Abeokuta"
                            aria-invalid={Boolean(fieldErrors.city)}
                            className={`w-full px-3.5 py-2.5 min-h-[48px] rounded-xl bg-[#FFF6F9] border-[1.5px] text-sm text-[#3A1626] focus:border-[#D13069] focus:outline-none ${
                              fieldErrors.city
                                ? 'border-[#9C1F4C]'
                                : 'border-[#F5C3D3]'
                            }`}
                          />
                          {fieldErrors.city && (
                            <p className="text-xs text-[#9C1F4C] mt-1">
                              {fieldErrors.city}
                            </p>
                          )}
                        </div>
                      </div>

                      {user.addresses.length < 10 && (
                        <label className="flex items-center gap-2 text-xs text-[#3A1626] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={saveNewAddress}
                            onChange={(e) => setSaveNewAddress(e.target.checked)}
                            className="accent-[#D13069] w-4 h-4"
                          />
                          <span>Save this address to my account</span>
                        </label>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                /* Guest Single Delivery Form */
                <div className="space-y-3 pt-1">
                  <span className="block text-sm font-medium text-[#3A1626]">
                    Delivery option
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setGuestDeliveryType('delivery')}
                      className={`py-2.5 px-4 min-h-[44px] rounded-full border text-sm font-medium transition-colors cursor-pointer ${
                        guestDeliveryType === 'delivery'
                          ? 'bg-[#D13069] border-[#D13069] text-white'
                          : 'bg-[#FFF6F9] border-[#F5C3D3] text-[#3A1626] hover:border-[#D13069]'
                      }`}
                    >
                      Deliver to address
                    </button>
                    <button
                      type="button"
                      onClick={() => setGuestDeliveryType('pickup')}
                      className={`py-2.5 px-4 min-h-[44px] rounded-full border text-sm font-medium transition-colors cursor-pointer ${
                        guestDeliveryType === 'pickup'
                          ? 'bg-[#D13069] border-[#D13069] text-white'
                          : 'bg-[#FFF6F9] border-[#F5C3D3] text-[#3A1626] hover:border-[#D13069]'
                      }`}
                    >
                      Abeokuta Pickup (Free)
                    </button>
                  </div>

                  {guestDeliveryType === 'delivery' ? (
                    <div className="space-y-3">
                      <div>
                        <label
                          htmlFor="co-address"
                          className="block text-sm font-medium text-[#3A1626] mb-1.5"
                        >
                          Address
                        </label>
                        <input
                          ref={streetRef}
                          id="co-address"
                          type="text"
                          autoComplete="street-address"
                          required
                          value={street}
                          onChange={(e) => {
                            setStreet(e.target.value);
                            clearFieldError('street');
                          }}
                          placeholder="House number and street"
                          aria-invalid={Boolean(fieldErrors.street)}
                          className={`w-full px-3.5 py-2.5 min-h-[48px] rounded-xl bg-[#FFF6F9] border-[1.5px] text-[#3A1626] focus:border-[#D13069] focus:outline-none ${
                            fieldErrors.street
                              ? 'border-[#9C1F4C]'
                              : 'border-[#F5C3D3]'
                          }`}
                        />
                        {fieldErrors.street && (
                          <p className="text-xs text-[#9C1F4C] mt-1">
                            {fieldErrors.street}
                          </p>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label
                            htmlFor="co-landmark"
                            className="block text-xs font-medium text-[#3A1626] mb-1"
                          >
                            Landmark (optional)
                          </label>
                          <input
                            id="co-landmark"
                            type="text"
                            value={landmark}
                            onChange={(e) => setLandmark(e.target.value)}
                            className="w-full px-3.5 py-2.5 min-h-[48px] rounded-xl bg-[#FFF6F9] border-[1.5px] border-[#F5C3D3] text-sm text-[#3A1626] focus:border-[#D13069] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="co-city"
                            className="block text-xs font-medium text-[#3A1626] mb-1"
                          >
                            City or town
                          </label>
                          <input
                            ref={cityRef}
                            id="co-city"
                            type="text"
                            value={city}
                            onChange={(e) => {
                              setCity(e.target.value);
                              clearFieldError('city');
                            }}
                            placeholder="Abeokuta"
                            aria-invalid={Boolean(fieldErrors.city)}
                            className={`w-full px-3.5 py-2.5 min-h-[48px] rounded-xl bg-[#FFF6F9] border-[1.5px] text-sm text-[#3A1626] focus:border-[#D13069] focus:outline-none ${
                              fieldErrors.city
                                ? 'border-[#9C1F4C]'
                                : 'border-[#F5C3D3]'
                            }`}
                          />
                          {fieldErrors.city && (
                            <p className="text-xs text-[#9C1F4C] mt-1">
                              {fieldErrors.city}
                            </p>
                          )}
                        </div>
                        <div>
                          <label
                            htmlFor="co-state"
                            className="block text-xs font-medium text-[#3A1626] mb-1"
                          >
                            State
                          </label>
                          <select
                            id="co-state"
                            value={stateName}
                            onChange={(e) => setStateName(e.target.value)}
                            className="w-full px-3.5 py-2.5 min-h-[48px] rounded-xl bg-[#FFF6F9] border-[1.5px] border-[#F5C3D3] text-sm text-[#3A1626] focus:border-[#D13069] focus:outline-none"
                          >
                            {NIGERIAN_STATES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-[#7C5666] bg-[#FCE7EE] border border-[#F5C3D3] rounded-xl p-3">
                      Pickup address: Ibara / Oke-Ilewo Studio, Abeokuta. No street address needed.
                    </p>
                  )}
                </div>
              )}

              <div>
                <label
                  htmlFor="co-note"
                  className="block text-sm font-medium text-[#3A1626] mb-1.5"
                >
                  Note (optional)
                </label>
                <input
                  id="co-note"
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Optional ribbon colour or delivery note"
                  className="w-full px-3.5 py-2.5 min-h-[48px] rounded-xl bg-[#FFF6F9] border-[1.5px] border-[#F5C3D3] text-[#3A1626] focus:border-[#D13069] focus:outline-none"
                />
              </div>

              {/* Discount Code Toggle & Input (10.6) */}
              <div className="space-y-1.5">
                {appliedPromo ? (
                  <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 min-h-[48px] rounded-xl bg-[#FCE7EE] border-[1.5px] border-[#D13069] text-sm">
                    <span className="font-medium text-[#3A1626]">
                      {appliedPromo.code}{' '}
                      <span className="text-xs font-normal text-[#7C5666]">
                        ({appliedPromo.label})
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setAppliedPromo(null);
                        setPromoError('');
                      }}
                      className="text-xs font-medium text-[#D13069] hover:text-[#9C1F4C] underline cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ) : !showPromoBox && !promoError ? (
                  <button
                    type="button"
                    onClick={() => setShowPromoBox(true)}
                    className="text-xs font-medium text-[#D13069] hover:text-[#9C1F4C] underline cursor-pointer"
                  >
                    Add a discount code
                  </button>
                ) : (
                  <div className="space-y-1.5">
                    <label
                      htmlFor="co-promo"
                      className="block text-sm font-medium text-[#3A1626]"
                    >
                      Discount code
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="co-promo"
                        type="text"
                        value={promoInput}
                        onChange={(e) => {
                          setPromoInput(e.target.value);
                          if (promoError) setPromoError('');
                        }}
                        placeholder="Enter discount code"
                        className="flex-1 px-3.5 py-2.5 min-h-[48px] rounded-xl bg-[#FFF6F9] border-[1.5px] border-[#F5C3D3] text-sm text-[#3A1626] uppercase placeholder:normal-case focus:border-[#D13069] focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={applyingPromo}
                        onClick={handleApplyPromo}
                        className="px-5 py-2.5 min-h-[48px] rounded-full border border-[#F5C3D3] bg-[#FFF6F9] hover:border-[#D13069] text-sm font-medium text-[#3A1626] transition-colors cursor-pointer"
                      >
                        {applyingPromo ? 'Applying…' : 'Apply'}
                      </button>
                    </div>
                  </div>
                )}
                {promoError && (
                  <p role="alert" className="text-xs text-[#9C1F4C]">
                    {promoError}
                  </p>
                )}
              </div>

              {/* Order Summary Box */}
              <div className="border-t border-[#F5C3D3] pt-4 space-y-2 text-sm">
                <div className="flex justify-between text-[#7C5666]">
                  <span>Subtotal</span>
                  <span className="tabular-nums text-[#3A1626]">
                    {formatNaira(subtotalNaira)}
                  </span>
                </div>
                <div className="flex justify-between text-[#7C5666]">
                  <span>Total weight</span>
                  <span className="tabular-nums text-[#3A1626]">{formatWeight(totalWeightGrams)}</span>
                </div>
                {discountNaira > 0 && appliedPromo && (
                  <div className="flex justify-between text-[#9C1F4C]">
                    <span>Code {appliedPromo.code}</span>
                    <span className="tabular-nums font-medium">
                      −{formatNaira(discountNaira)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-[#7C5666]">
                  <span>Delivery ({activeDeliveryZone.name})</span>
                  <span className="tabular-nums text-[#3A1626]">
                    {appliedPromo?.freeDelivery && baseDeliveryFeeNaira > 0 ? (
                      <>
                        <span className="line-through text-[#7C5666] mr-1.5">
                          {formatNaira(baseDeliveryFeeNaira)}
                        </span>
                        <strong className="text-[#9C1F4C]">Free</strong>
                      </>
                    ) : deliveryFeeNaira === 0 ? (
                      'Free'
                    ) : (
                      formatNaira(deliveryFeeNaira)
                    )}
                  </span>
                </div>
                <div>
                  <div className="flex justify-between items-center text-[#7C5666]">
                    <span className="inline-flex items-center gap-1.5">
                      <span>Payment processing fee</span>
                      <button
                        type="button"
                        onClick={() => setShowFeeInfo((v) => !v)}
                        aria-expanded={showFeeInfo}
                        aria-label="About the payment processing fee"
                        className="inline-flex items-center justify-center w-5 h-5 rounded-full text-[#D13069] hover:bg-[#FCE7EE] cursor-pointer"
                      >
                        <Info className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </span>
                    <span className="tabular-nums text-[#3A1626]">
                      {storeSettings?.customerPaysFee === false
                        ? 'Included'
                        : formatNaira(paystackFeeNaira)}
                    </span>
                  </div>
                  {showFeeInfo && (
                    <p className="mt-1.5 text-xs text-[#7C5666] bg-[#FCE7EE] border border-[#F5C3D3] rounded-xl px-3 py-2">
                      {storeSettings?.paystackFeeInfoNote || CONFIG.paystackFeeInfoNote}
                    </p>
                  )}
                </div>
                <div className="border-t border-[#F5C3D3] pt-2.5 flex justify-between items-baseline">
                  <span className="font-semibold text-[#3A1626]">Total</span>
                  <span className="font-display text-xl font-bold text-[#D13069] tabular-nums">
                    {formatNaira(totalNaira)}
                  </span>
                </div>
                {quoteError && (
                  <p role="alert" className="text-xs text-[#9C1F4C]">
                    {quoteError}
                  </p>
                )}
              </div>
            </form>
          )}

          {/* VIEW 2B: FLUTTERWAVE PREVIEW CHECKOUT */}
          {view === 'paystack-modal' && pendingDraft && (
            <div className="space-y-5">
              {errorMsg && (
                <div
                  role="alert"
                  className="flex items-start gap-2 p-3 rounded-lg bg-[#FCE7EE] border border-[#9C1F4C]/30 text-sm text-[#9C1F4C] font-medium"
                >
                  <AlertCircle
                    className="w-4 h-4 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="bg-[#FCE7EE] border border-[#F5C3D3] rounded-xl p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs text-[#7C5666]">Paying Bamsthetics.ng</p>
                  <p className="text-xs text-[#7C5666] truncate max-w-[200px]">
                    {pendingDraft.email}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-display text-2xl font-bold text-[#D13069] tabular-nums">
                    {formatNaira(pendingDraft.totalNaira)}
                  </p>
                  <p className="text-[11px] text-[#7C5666]">
                    Ref: {pendingDraft.reference}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-sm font-medium text-[#3A1626]">
                  Choose Flutterwave payment method
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'Card', icon: CreditCard },
                      { id: 'Bank Transfer', icon: Building2 },
                      { id: 'USSD', icon: Smartphone },
                    ] as const
                  ).map(({ id, icon: Icon }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setPayChannel(id)}
                      className={`p-3 rounded-lg border text-center flex flex-col items-center gap-1.5 text-xs font-medium transition-colors cursor-pointer ${
                        payChannel === id
                          ? 'bg-[#D13069] border-[#D13069] text-white'
                          : 'bg-[#FCE7EE]/60 border-[#F5C3D3] text-[#3A1626] hover:border-[#D13069]'
                      }`}
                    >
                      <Icon className="w-4 h-4" aria-hidden="true" />
                      <span>{id}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-[#FCE7EE]/50 border border-[#F5C3D3] rounded-xl p-4 space-y-2 text-sm">
                {payChannel === 'Card' && (
                  <p className="text-[#3A1626]">
                    Pay securely with Visa, Mastercard, or Verve via Flutterwave.
                  </p>
                )}
                {payChannel === 'Bank Transfer' && (
                  <p className="text-[#3A1626]">
                    Instant Nigerian bank transfer to a single-use Flutterwave checkout account.
                  </p>
                )}
                {payChannel === 'USSD' && (
                  <p className="text-[#3A1626]">
                    Dial your bank’s USSD code (GTBank *737#, Zenith *966#, Access *901#, UBA *919#) to authorize.
                  </p>
                )}
                <p className="text-xs text-[#7C5666] pt-1 border-t border-[#F5C3D3]">
                  Delivery: {pendingDraft.recipientName} · {pendingDraft.addressText}
                </p>
              </div>
            </div>
          )}

          {/* VIEW 3: PAYMENT SUCCESS */}
          {view === 'success' && completedOrder && (
            <div data-print-area="cart-receipt" className="space-y-6 py-2">
              <div className="text-center space-y-2 border-b border-[#F5C3D3] pb-5">
                <CheckCircle2
                  className="w-11 h-11 text-[#D13069] mx-auto"
                  aria-hidden="true"
                />
                <h3 className="font-display text-2xl font-bold text-[#3A1626]">
                  Payment received. Thank you!
                </h3>
                <p className="text-sm text-[#7C5666]">
                  {completedOrder.paystackVerified
                    ? `Order #${completedOrder.orderNumber} is verified and queued for packing in Abeokuta.`
                    : `Order #${completedOrder.orderNumber} was recorded (${completedOrder.status}).`}
                </p>
                <p className="text-xs text-[#9C1F4C] font-medium tabular-nums">
                  Reference: {completedOrder.reference} · {completedOrder.channel}
                </p>
              </div>

              <div className="space-y-2 text-sm">
                <p className="font-medium text-[#3A1626]">Order summary</p>
                <ul className="divide-y divide-[#F5C3D3] border-t border-b border-[#F5C3D3]">
                  {completedOrder.items.map((item, idx) => (
                    <li
                      key={`${item.productId}-${idx}`}
                      className="py-2.5 flex justify-between gap-3"
                    >
                      <span className="text-[#3A1626]">
                        {item.quantity}× {item.name}{' '}
                        <span className="text-[#7C5666]">({item.variant})</span>
                      </span>
                      <span className="tabular-nums font-medium text-[#3A1626] shrink-0">
                        {formatNaira(item.lineTotalNaira)}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="space-y-1.5 pt-2">
                  {completedOrder.shippingWeightGrams !== undefined && (
                    <div className="flex justify-between text-[#7C5666]">
                      <span>Total weight</span>
                      <span className="tabular-nums">{formatWeight(completedOrder.shippingWeightGrams)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-[#7C5666]">
                    <span>Subtotal</span>
                    <span className="tabular-nums">
                      {formatNaira(completedOrder.subtotalNaira)}
                    </span>
                  </div>
                  {Boolean(completedOrder.discountNaira) && (
                    <div className="flex justify-between text-[#9C1F4C]">
                      <span>
                        Discount
                        {completedOrder.discountCode
                          ? ` (${completedOrder.discountCode})`
                          : ''}
                      </span>
                      <span className="tabular-nums">
                        -{formatNaira(completedOrder.discountNaira || 0)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between text-[#7C5666]">
                    <span>Delivery ({completedOrder.deliveryZoneName})</span>
                    <span className="tabular-nums">
                      {completedOrder.deliveryFeeNaira === 0
                        ? 'Free'
                        : formatNaira(completedOrder.deliveryFeeNaira)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#7C5666]">
                    <span>Payment processing fee</span>
                    <span className="tabular-nums">
                      {formatNaira(
                        completedOrder.processing_fee ??
                          completedOrder.paystackFeeNaira
                      )}
                    </span>
                  </div>
                  <div className="flex justify-between font-semibold text-[#3A1626] pt-1.5 border-t border-[#F5C3D3]">
                    <span>Total paid</span>
                    <span className="font-display text-lg text-[#D13069] tabular-nums">
                      {formatNaira(completedOrder.totalNaira)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="bg-[#FCE7EE] border border-[#F5C3D3] rounded-xl p-4 text-xs text-[#3A1626] space-y-1">
                <p className="font-semibold">Delivery details</p>
                <p>
                  {completedOrder.recipientName} · {completedOrder.recipientPhone}
                </p>
                <p>{completedOrder.deliveryZoneName}</p>
                <p className="text-[#7C5666]">{completedOrder.address}</p>
                <a
                  href={`#/orders/${completedOrder.orderNumber}`}
                  onClick={(e) => {
                    e.preventDefault();
                    setView('cart');
                    onClose();
                    onNavigate(`#/orders/${completedOrder.orderNumber}`);
                  }}
                  className="inline-block text-[#D13069] font-medium underline pt-1"
                >
                  Track order #{completedOrder.orderNumber}
                </a>
              </div>

              {!user && (
                <div className="bg-[#FFF6F9] border border-[#D13069] rounded-xl p-4 space-y-2">
                  <p className="text-sm font-medium text-[#3A1626]">
                    Want faster checkout next time?
                  </p>
                  <button
                    type="button"
                    onClick={handleCreateAccountFromSuccess}
                    className="text-sm font-medium text-[#D13069] hover:text-[#9C1F4C] underline cursor-pointer"
                  >
                    Create an account to save this address
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Drawer Footer Actions */}
        {view === 'cart' && detailedItems.length > 0 && (
          <div className="p-5 border-t border-[#F5C3D3] bg-[#FCE7EE] space-y-3">
            <div className="flex items-baseline justify-between">
              <span className="text-sm text-[#7C5666]">Subtotal</span>
              <span className="font-display text-2xl font-bold text-[#D13069] tabular-nums">
                {formatNaira(subtotalNaira)}
              </span>
            </div>
            <p className="text-xs text-[#7C5666]">
              Total weight {formatWeight(totalWeightGrams)}. Delivery and payment fee are added at checkout
            </p>
            {!isOnline && (
              <p className="text-xs font-medium text-[#9C1F4C]">
                You’re offline. Your cart is saved.
              </p>
            )}
            <button
              type="button"
              disabled={hasUnavailableItems || !isOnline}
              onClick={handleOpenCheckoutView}
              className="w-full py-3.5 min-h-[48px] rounded-full bg-[#D13069] hover:bg-[#9C1F4C] disabled:bg-[#F5C3D3] disabled:text-[#7C5666] disabled:cursor-not-allowed text-white font-medium text-base transition-colors cursor-pointer"
            >
              {!isOnline
                ? 'Offline — connect to check out'
                : hasUnavailableItems
                  ? 'Update unavailable items to check out'
                  : 'Checkout'}
            </button>
          </div>
        )}

        {view === 'checkout' && (
          <div className="relative p-5 border-t border-[#F5C3D3] bg-[#FCE7EE] space-y-2.5">
            {processingPay && (
              <div
                role="status"
                aria-live="polite"
                className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-[#FCE7EE]/95 px-6 text-center"
              >
                <Loader2 className="w-8 h-8 animate-spin text-[#D13069]" aria-hidden="true" />
                <p className="font-display text-xl font-semibold text-[#3A1626]">
                  Confirming your payment…
                </p>
                <p className="text-xs text-[#7C5666]">
                  This usually takes a few seconds. Please keep this page open.
                </p>
              </div>
            )}
            {errorMsg && (
              <div
                role="alert"
                className="flex flex-col gap-2 p-3 rounded-xl bg-[#FFF6F9] border border-[#9C1F4C]/35 text-xs text-[#9C1F4C] font-medium"
              >
                <span>{errorMsg}</span>
                {paystackLoadError && (
                  <button
                    type="button"
                    onClick={() => window.location.reload()}
                    className="self-start px-3 py-1.5 rounded-full bg-[#D13069] text-white text-xs font-medium cursor-pointer"
                  >
                    Refresh page
                  </button>
                )}
                {soldOutConflict && hasUnavailableItems && (
                  <button
                    type="button"
                    onClick={handleRemoveUnavailableItems}
                    className="self-start px-3 py-1.5 rounded-full bg-[#D13069] text-white text-xs font-medium cursor-pointer"
                  >
                    Remove unavailable items
                  </button>
                )}
              </div>
            )}
            <button
              type="submit"
              form="checkout-form"
              disabled={openingPaystack || processingPay || !isOnline}
              className="w-full inline-flex items-center justify-center gap-2 py-3.5 min-h-[48px] rounded-full bg-[#D13069] hover:bg-[#9C1F4C] disabled:opacity-75 disabled:cursor-not-allowed text-white font-medium text-base transition-colors cursor-pointer"
            >
              <Lock className="w-4 h-4" aria-hidden="true" />
              <span>
                {!isOnline
                  ? 'Offline — connect to pay'
                  : openingPaystack || processingPay
                    ? 'Opening Flutterwave…'
                    : `Pay ${formatNaira(totalNaira)} with Flutterwave`}
              </span>
            </button>
            <p className="text-[11px] text-center text-[#7C5666]">
              Card, Bank Transfer & USSD · Secured by Flutterwave
            </p>
            <p className="text-[11px] text-center text-[#7C5666]">
              By continuing you agree to our{' '}
              <a
                href="#/terms"
                onClick={(e) => {
                  e.preventDefault();
                  onClose();
                  onNavigate('#/terms');
                }}
                className="text-[#D13069] hover:underline"
              >
                Terms
              </a>{' '}
              and{' '}
              <a
                href="#/privacy"
                onClick={(e) => {
                  e.preventDefault();
                  onClose();
                  onNavigate('#/privacy');
                }}
                className="text-[#D13069] hover:underline"
              >
                Privacy policy
              </a>
              .
            </p>
          </div>
        )}

        {view === 'paystack-modal' && pendingDraft && (
          <div className="p-5 border-t border-[#F5C3D3] bg-[#FCE7EE] space-y-2.5">
            <button
              type="button"
              disabled={processingPay || !isOnline}
              onClick={handleConfirmPreviewPayment}
              className="w-full py-3.5 min-h-[48px] rounded-full bg-[#D13069] hover:bg-[#9C1F4C] disabled:opacity-70 text-white font-medium text-base transition-colors cursor-pointer"
            >
              {!isOnline
                ? 'Offline — connect to pay'
                : processingPay
                  ? 'Opening Flutterwave…'
                  : `Authorize ${formatNaira(pendingDraft.totalNaira)} (${payChannel})`}
            </button>
            {!CONFIG.flutterwavePublicKey && (
              <p className="text-[11px] text-center text-[#7C5666]">
                Payments are not set up yet. Add your Flutterwave public key in settings.
              </p>
            )}
          </div>
        )}

        {view === 'success' && (
          <div className="no-print p-5 border-t border-[#F5C3D3] bg-[#FCE7EE] flex gap-3">
            <button
              type="button"
              onClick={() =>
                printReceipt(document.querySelector<HTMLElement>('[data-print-area="cart-receipt"]'))
              }
              className="flex-1 py-3 min-h-[48px] rounded-full border border-[#F5C3D3] bg-[#FFF6F9] hover:border-[#D13069] text-[#3A1626] text-sm font-medium transition-colors cursor-pointer"
            >
              Print receipt
            </button>
            <button
              type="button"
              onClick={() => {
                setView('cart');
                onClose();
                onNavigate('#/');
              }}
              className="flex-1 py-3 min-h-[48px] rounded-full bg-[#D13069] hover:bg-[#9C1F4C] text-white text-sm font-medium transition-colors cursor-pointer"
            >
              Keep shopping
            </button>
          </div>
        )}
      </aside>
    </div>
  );
};
