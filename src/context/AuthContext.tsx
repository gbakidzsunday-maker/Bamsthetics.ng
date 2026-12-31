import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  Category,
  ComplaintRecord,
  CustomerAccount,
  HomeAddress,
  OrderRecord,
  Product,
  SavedAddress,
  StoreSettings,
  TransactionRecord,
  apiFetch,
} from '../data/store';

const GUEST_WISHLIST_KEY = 'bamsthetics_wishlist_v1';

export interface GuestPrefillStage {
  fullName: string;
  email: string;
  phone: string;
  street?: string;
  landmark?: string;
  city?: string;
  state?: string;
}

interface AuthContextValue {
  user: CustomerAccount | null;
  authReady: boolean;
  categories: Category[];
  products: Product[];
  storeSettings: Partial<StoreSettings> | null;
  isOnline: boolean;
  sessionExpiredNotice: boolean;
  catalogError: string | null;
  wishlistIds: string[];
  orders: OrderRecord[];
  transactions: TransactionRecord[];
  complaints: ComplaintRecord[];
  toastMessage: string | null;
  guestPrefill: GuestPrefillStage | null;
  returnToHash: string;
  showToast: (msg: string) => void;
  dismissToast: () => void;
  clearSessionExpiredNotice: () => void;
  setReturnToHash: (hash: string) => void;
  setGuestPrefill: (stage: GuestPrefillStage | null) => void;
  refreshCatalog: () => Promise<void>;
  refreshStoreConfig: () => Promise<void>;
  refreshAccountData: () => Promise<void>;
  refreshUser: () => Promise<void>;
  registerAccount: (input: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  loginAccount: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
  logoutAllDevices: () => Promise<void>;
  updateProfile: (input: {
    fullName: string;
    email: string;
    phone: string;
    homeAddress?: HomeAddress;
  }) => Promise<{ ok: boolean; error?: string; emailPending?: boolean }>;
  confirmPendingEmail: () => Promise<void>;
  addOrUpdateAddress: (
    address: Omit<SavedAddress, 'id'> & { id?: string }
  ) => Promise<{ ok: boolean; error?: string }>;
  deleteAddress: (addressId: string) => Promise<{ ok: boolean; error?: string }>;
  setDefaultAddress: (addressId: string) => Promise<void>;
  changePassword: (
    currentPassword: string,
    newPassword: string
  ) => Promise<{ ok: boolean; error?: string }>;
  updateNotifications: (notifications: {
    orderUpdates: boolean;
    offersAndArrivals: boolean;
  }) => Promise<void>;
  deleteAccount: (
    password: string
  ) => Promise<{ ok: boolean; error?: string }>;
  toggleWishlist: (productId: string) => Promise<void>;
  isInWishlist: (productId: string) => boolean;
  validatePromoCode: (
    code: string,
    subtotalNaira: number,
    deliveryFeeNaira?: number,
    email?: string
  ) => Promise<{
    ok: boolean;
    code?: string;
    discountNaira?: number;
    freeDelivery?: boolean;
    deliveryDiscountNaira?: number;
    label?: string;
    error?: string;
  }>;
  validateCheckout: (payload: {
    reference?: string;
    items: Array<{ productId: string; variant: string; variantId?: string; quantity: number }>;
    deliveryType: 'pickup' | 'delivery';
    addressFields: {
      street: string;
      landmark: string;
      city: string;
      state: string;
    };
    discountCode?: string;
    email?: string;
  }) => Promise<{
    ok: boolean;
    status: number;
    data?: {
      valid: boolean;
      reference: string;
      subtotalNaira: number;
      discountNaira: number;
      freeDelivery: boolean;
      deliveryDiscountNaira: number;
      deliveryFeeNaira: number;
      paystackFeeNaira: number;
      totalNaira: number;
    };
    error?: string;
  }>;
  verifyCheckoutOrder: (payload: {
    reference: string;
    transactionId: string;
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
    payChannel: 'Card' | 'Bank Transfer' | 'USSD';
  }) => Promise<{ ok: boolean; order?: OrderRecord; error?: string }>;
  recordAbandonedTransaction: (payload: {
    reference: string;
    email: string;
    amountNaira: number;
  }) => Promise<void>;
  recordFailedTransaction: (payload: {
    reference: string;
    email: string;
    amountNaira: number;
    reason?: string;
  }) => Promise<void>;
  requestOrderCancellation: (
    orderId: string,
    reason?: string
  ) => Promise<{ ok: boolean; order?: OrderRecord; error?: string }>;
  uploadComplaintPhoto: (
    file: File
  ) => Promise<{ ok: boolean; url?: string; error?: string }>;
  submitComplaint: (input: {
    problemType: ComplaintRecord['problemType'];
    orderNumber: string;
    email: string;
    phone: string;
    description: string;
    photos: string[];
  }) => Promise<{ ok: boolean; complaint?: ComplaintRecord; error?: string }>;
  replyToComplaint: (
    reference: string,
    text: string,
    photos?: string[]
  ) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function readGuestWishlist(): string[] {
  try {
    const raw = localStorage.getItem(GUEST_WISHLIST_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function writeGuestWishlist(ids: string[]): void {
  try {
    localStorage.setItem(GUEST_WISHLIST_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage quota errors
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [user, setUser] = useState<CustomerAccount | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [storeSettings, setStoreSettings] = useState<Partial<StoreSettings> | null>(
    null
  );
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine !== false : true
  );
  const [sessionExpiredNotice, setSessionExpiredNotice] = useState(false);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [guestWishlist, setGuestWishlist] = useState<string[]>(readGuestWishlist);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [complaints, setComplaints] = useState<ComplaintRecord[]>([]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [returnToHash, setReturnToHash] = useState<string>('#/account');
  const [guestPrefill, setGuestPrefill] = useState<GuestPrefillStage | null>(
    null
  );

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  const dismissToast = useCallback(() => setToastMessage(null), []);
  const clearSessionExpiredNotice = useCallback(
    () => setSessionExpiredNotice(false),
    []
  );

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    writeGuestWishlist(guestWishlist);
  }, [guestWishlist]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    const onSessionExpired = () => {
      setUser(null);
      setOrders([]);
      setTransactions([]);
      setComplaints([]);
      setSessionExpiredNotice(true);
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('bamsthetics:session-expired', onSessionExpired);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('bamsthetics:session-expired', onSessionExpired);
    };
  }, []);

  const refreshStoreConfig = useCallback(async () => {
    const cfgRes = await apiFetch<{ settings: Partial<StoreSettings> }>(
      '/store-config'
    );
    if (cfgRes.ok && cfgRes.data?.settings) {
      setStoreSettings(cfgRes.data.settings);
    }
  }, []);

  const refreshCatalog = useCallback(async () => {
    setCatalogError(null);
    const [catRes, prodRes] = await Promise.all([
      apiFetch<{ categories: Category[] }>('/categories'),
      apiFetch<{ products: Product[] }>('/products'),
    ]);
    if (catRes.ok && catRes.data?.categories) {
      setCategories(catRes.data.categories);
    }
    if (prodRes.ok && prodRes.data?.products) {
      setProducts(prodRes.data.products);
    } else if (!prodRes.ok) {
      setCatalogError(
        prodRes.error || 'Could not load the latest store items. Please try again.'
      );
    }
  }, []);

  const refreshAccountData = useCallback(async () => {
    const [ordRes, txRes, cmpRes] = await Promise.all([
      apiFetch<{ orders: OrderRecord[] }>('/me/orders'),
      apiFetch<{ transactions: TransactionRecord[] }>('/me/transactions'),
      apiFetch<{ complaints: ComplaintRecord[] }>('/me/complaints'),
    ]);
    if (ordRes.ok && ordRes.data?.orders) setOrders(ordRes.data.orders);
    if (txRes.ok && txRes.data?.transactions)
      setTransactions(txRes.data.transactions);
    if (cmpRes.ok && cmpRes.data?.complaints)
      setComplaints(cmpRes.data.complaints);
  }, []);

  useEffect(() => {
    let active = true;
    async function init() {
      await Promise.all([refreshCatalog(), refreshStoreConfig()]);
      const meRes = await apiFetch<{ user: CustomerAccount | null }>('/me');
      if (!active) return;
      if (meRes.ok && meRes.data?.user) {
        setUser(meRes.data.user);
        await refreshAccountData();
      }
      setAuthReady(true);
    }
    init();
    return () => {
      active = false;
    };
  }, [refreshCatalog, refreshStoreConfig, refreshAccountData]);

  const wishlistIds = useMemo(
    () => (user ? user.wishlist : guestWishlist),
    [user, guestWishlist]
  );

  const mergeGuestWishlistIfAny = useCallback(async () => {
    const currentGuest = readGuestWishlist();
    if (currentGuest.length === 0) return null;
    const mergeRes = await apiFetch<{ wishlist: string[] }>('/me/wishlist/merge', {
      method: 'POST',
      body: JSON.stringify({ productIds: currentGuest }),
    });
    if (mergeRes.ok && mergeRes.data?.wishlist) {
      setGuestWishlist([]);
      writeGuestWishlist([]);
      return mergeRes.data.wishlist;
    }
    return null;
  }, []);

  const registerAccount = useCallback(
    async (input: {
      fullName: string;
      email: string;
      phone: string;
      password: string;
    }) => {
      const prefillAddress =
        guestPrefill?.street && guestPrefill?.city && guestPrefill?.state
          ? {
              street: guestPrefill.street,
              landmark: guestPrefill.landmark ?? '',
              city: guestPrefill.city,
              state: guestPrefill.state,
            }
          : undefined;

      const res = await apiFetch<{ user: CustomerAccount }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ ...input, prefillAddress }),
      });
      if (!res.ok || !res.data?.user) {
        return { ok: false, error: res.error ?? 'Unable to create account' };
      }
      let registeredUser = res.data.user;
      const merged = await mergeGuestWishlistIfAny();
      if (merged) {
        registeredUser = { ...registeredUser, wishlist: merged };
      }
      setUser(registeredUser);
      setSessionExpiredNotice(false);
      setGuestPrefill(null);
      await refreshAccountData();
      showToast('Account created');
      return { ok: true };
    },
    [guestPrefill, mergeGuestWishlistIfAny, refreshAccountData, showToast]
  );

  const loginAccount = useCallback(
    async (email: string, password: string) => {
      const res = await apiFetch<{ user: CustomerAccount }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      if (!res.ok || !res.data?.user) {
        return { ok: false, error: res.error ?? 'Email or password is incorrect' };
      }
      let loggedInUser = res.data.user;
      const merged = await mergeGuestWishlistIfAny();
      if (merged) {
        loggedInUser = { ...loggedInUser, wishlist: merged };
      }
      setUser(loggedInUser);
      setSessionExpiredNotice(false);
      await refreshAccountData();
      return { ok: true };
    },
    [mergeGuestWishlistIfAny, refreshAccountData]
  );

  const logout = useCallback(async () => {
    await apiFetch('/auth/logout', { method: 'POST' });
    setUser(null);
    setOrders([]);
    setTransactions([]);
    setComplaints([]);
    showToast('Logged out');
  }, [showToast]);

  const logoutAllDevices = useCallback(async () => {
    await apiFetch('/auth/logout-all', { method: 'POST' });
    setUser(null);
    setOrders([]);
    setTransactions([]);
    setComplaints([]);
    showToast('Logged out of all devices');
  }, [showToast]);

  const updateProfile = useCallback(
    async (input: {
      fullName: string;
      email: string;
      phone: string;
      homeAddress?: HomeAddress;
    }) => {
      const res = await apiFetch<{
        user: CustomerAccount;
        emailPending?: boolean;
      }>('/me', {
        method: 'PUT',
        body: JSON.stringify(input),
      });
      if (!res.ok || !res.data?.user) {
        return { ok: false, error: res.error ?? 'Could not save profile' };
      }
      setUser(res.data.user);
      showToast(
        res.data.emailPending
          ? 'Profile saved · Confirmation link sent to new email'
          : 'Profile saved'
      );
      return { ok: true, emailPending: res.data.emailPending };
    },
    [showToast]
  );

  const confirmPendingEmail = useCallback(async () => {
    const res = await apiFetch<{ user: CustomerAccount }>('/me/confirm-email', {
      method: 'POST',
    });
    if (res.ok && res.data?.user) {
      setUser(res.data.user);
      showToast('Email address confirmed');
    }
  }, [showToast]);

  const addOrUpdateAddress = useCallback(
    async (address: Omit<SavedAddress, 'id'> & { id?: string }) => {
      const isEdit = Boolean(address.id);
      const res = await apiFetch<{ addresses: SavedAddress[] }>(
        isEdit ? `/me/addresses/${address.id}` : '/me/addresses',
        {
          method: isEdit ? 'PUT' : 'POST',
          body: JSON.stringify(address),
        }
      );
      if (!res.ok || !res.data?.addresses) {
        return { ok: false, error: res.error ?? 'Could not save address' };
      }
      setUser((prev) =>
        prev ? { ...prev, addresses: res.data!.addresses } : prev
      );
      showToast(isEdit ? 'Address updated' : 'Address added');
      return { ok: true };
    },
    [showToast]
  );

  const deleteAddress = useCallback(
    async (addressId: string) => {
      const res = await apiFetch<{ addresses: SavedAddress[] }>(
        `/me/addresses/${addressId}`,
        { method: 'DELETE' }
      );
      if (!res.ok || !res.data?.addresses) {
        return { ok: false, error: res.error ?? 'Could not delete address' };
      }
      setUser((prev) =>
        prev ? { ...prev, addresses: res.data!.addresses } : prev
      );
      showToast('Address deleted');
      return { ok: true };
    },
    [showToast]
  );

  const setDefaultAddress = useCallback(
    async (addressId: string) => {
      const res = await apiFetch<{ addresses: SavedAddress[] }>(
        `/me/addresses/${addressId}/default`,
        { method: 'POST' }
      );
      if (res.ok && res.data?.addresses) {
        setUser((prev) =>
          prev ? { ...prev, addresses: res.data!.addresses } : prev
        );
        showToast('Default address updated');
      }
    },
    [showToast]
  );

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      const res = await apiFetch('/me/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      if (!res.ok) {
        return { ok: false, error: res.error ?? 'Could not update password' };
      }
      showToast('Password updated');
      return { ok: true };
    },
    [showToast]
  );

  const updateNotifications = useCallback(
    async (notifications: {
      orderUpdates: boolean;
      offersAndArrivals: boolean;
    }) => {
      const res = await apiFetch<{
        notifications: { orderUpdates: boolean; offersAndArrivals: boolean };
      }>('/me/settings', {
        method: 'PUT',
        body: JSON.stringify(notifications),
      });
      if (res.ok && res.data?.notifications) {
        setUser((prev) =>
          prev ? { ...prev, notifications: res.data!.notifications } : prev
        );
        showToast('Notification preferences saved');
      }
    },
    [showToast]
  );

  const deleteAccount = useCallback(
    async (password: string) => {
      const res = await apiFetch('/me', {
        method: 'DELETE',
        body: JSON.stringify({ password }),
      });
      if (!res.ok) {
        return { ok: false, error: res.error ?? 'Could not delete account' };
      }
      setUser(null);
      setOrders([]);
      setTransactions([]);
      setComplaints([]);
      showToast('Account deleted');
      return { ok: true };
    },
    [showToast]
  );

  const toggleWishlist = useCallback(
    async (productId: string) => {
      if (user) {
        const exists = user.wishlist.includes(productId);
        const res = await apiFetch<{ wishlist: string[] }>(
          `/me/wishlist/${encodeURIComponent(productId)}`,
          { method: exists ? 'DELETE' : 'POST' }
        );
        if (res.ok && res.data?.wishlist) {
          setUser((prev) =>
            prev ? { ...prev, wishlist: res.data!.wishlist } : prev
          );
          showToast(exists ? 'Removed from wishlist' : 'Saved to wishlist');
        }
      } else {
        const exists = guestWishlist.includes(productId);
        const nextList = exists
          ? guestWishlist.filter((id) => id !== productId)
          : [...guestWishlist, productId];
        setGuestWishlist(nextList);
        showToast(exists ? 'Removed from wishlist' : 'Saved to wishlist');
      }
    },
    [user, guestWishlist, showToast]
  );

  const isInWishlist = useCallback(
    (productId: string) => wishlistIds.includes(productId),
    [wishlistIds]
  );

  const validatePromoCode = useCallback(
    async (
      code: string,
      subtotalNaira: number,
      deliveryFeeNaira = 0,
      email = ''
    ) => {
      const res = await apiFetch<{
        valid: boolean;
        code: string;
        discountNaira: number;
        freeDelivery?: boolean;
        deliveryDiscountNaira?: number;
        label: string;
      }>('/checkout/promo', {
        method: 'POST',
        body: JSON.stringify({ code, subtotalNaira, deliveryFeeNaira, email }),
      });
      if (!res.ok || !res.data?.valid) {
        return {
          ok: false,
          error: res.error ?? 'Invalid discount code.',
        };
      }
      return {
        ok: true,
        code: res.data.code,
        discountNaira: res.data.discountNaira,
        freeDelivery: Boolean(res.data.freeDelivery),
        deliveryDiscountNaira: Number(res.data.deliveryDiscountNaira || 0),
        label: res.data.label,
      };
    },
    []
  );

  const validateCheckout = useCallback(
    async (payload: {
      reference?: string;
      items: Array<{ productId: string; variant: string; variantId?: string; quantity: number }>;
      deliveryType: 'pickup' | 'delivery';
      addressFields: {
        street: string;
        landmark: string;
        city: string;
        state: string;
      };
      discountCode?: string;
      email?: string;
    }) => {
      const res = await apiFetch<{
        valid: boolean;
        reference: string;
        subtotalNaira: number;
        discountNaira: number;
        freeDelivery: boolean;
        deliveryDiscountNaira: number;
        deliveryFeeNaira: number;
        paystackFeeNaira: number;
        totalNaira: number;
      }>('/checkout/validate', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (!res.ok || !res.data?.valid) {
        return {
          ok: false,
          status: res.status,
          error: res.error ?? 'Some items in your cart are unavailable.',
        };
      }
      return {
        ok: true,
        status: res.status,
        data: res.data,
      };
    },
    []
  );

  const verifyCheckoutOrder = useCallback(
    async (payload: {
      reference: string;
      transactionId: string;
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
      payChannel: 'Card' | 'Bank Transfer' | 'USSD';
    }) => {
      const res = await apiFetch<{
        order: OrderRecord;
        transaction: TransactionRecord;
      }>('/checkout/verify', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (!res.ok || !res.data?.order) {
        if (user) await refreshAccountData();
        return {
          ok: false,
          status: res.status,
          isServerError: res.isServerError,
          error: res.error ?? 'Payment verification failed.',
        };
      }
      if (user) {
        setOrders((prev) => [res.data!.order, ...prev]);
        setTransactions((prev) => [res.data!.transaction, ...prev]);
      }
      void refreshCatalog();
      return { ok: true, order: res.data.order };
    },
    [user, refreshAccountData, refreshCatalog]
  );

  const recordAbandonedTransaction = useCallback(
    async (payload: {
      reference: string;
      email: string;
      amountNaira: number;
    }) => {
      await apiFetch('/transactions/abandoned', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (user) {
        await refreshAccountData();
      }
    },
    [user, refreshAccountData]
  );

  const recordFailedTransaction = useCallback(
    async (payload: {
      reference: string;
      email: string;
      amountNaira: number;
      reason?: string;
    }) => {
      await apiFetch('/transactions/failed', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (user) {
        await refreshAccountData();
      }
    },
    [user, refreshAccountData]
  );

  const requestOrderCancellation = useCallback(
    async (orderId: string, reason = '') => {
      const res = await apiFetch<{ order: OrderRecord }>(
        `/me/orders/${encodeURIComponent(orderId)}/cancel-request`,
        {
          method: 'POST',
          body: JSON.stringify({ reason }),
        }
      );
      if (!res.ok || !res.data?.order) {
        return {
          ok: false,
          error: res.error ?? 'Could not submit cancellation request.',
        };
      }
      setOrders((prev) =>
        prev.map((o) =>
          o.orderNumber === res.data!.order.orderNumber ? res.data!.order : o
        )
      );
      showToast('Cancellation request sent');
      return { ok: true, order: res.data.order };
    },
    [showToast]
  );

  const uploadComplaintPhoto = useCallback(async (file: File) => {
    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      return { ok: false, error: 'Only JPG or PNG images are allowed.' };
    }
    if (file.size > 5 * 1024 * 1024) {
      return { ok: false, error: 'Each image must be 5 MB or smaller.' };
    }

    const dataBase64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Could not read file.'));
      reader.readAsDataURL(file);
    });

    const res = await apiFetch<{ url: string }>('/uploads', {
      method: 'POST',
      body: JSON.stringify({
        filename: file.name,
        mimeType: file.type,
        dataBase64,
      }),
    });
    if (!res.ok || !res.data?.url) {
      return { ok: false, error: res.error ?? 'Failed to upload image.' };
    }
    return { ok: true, url: res.data.url };
  }, []);

  const submitComplaint = useCallback(
    async (input: {
      problemType: ComplaintRecord['problemType'];
      orderNumber: string;
      email: string;
      phone: string;
      description: string;
      photos: string[];
    }) => {
      const res = await apiFetch<{ complaint: ComplaintRecord }>('/complaints', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      if (!res.ok || !res.data?.complaint) {
        return { ok: false, error: res.error ?? 'Could not submit complaint.' };
      }
      if (user) {
        setComplaints((prev) => [res.data!.complaint, ...prev]);
      }
      showToast('Complaint received');
      return { ok: true, complaint: res.data.complaint };
    },
    [user, showToast]
  );

  const replyToComplaint = useCallback(
    async (reference: string, text: string, photos: string[] = []) => {
      const res = await apiFetch<{ complaint: ComplaintRecord }>(
        `/me/complaints/${encodeURIComponent(reference)}/reply`,
        {
          method: 'POST',
          body: JSON.stringify({ text, photos }),
        }
      );
      if (res.ok && res.data?.complaint) {
        setComplaints((prev) =>
          prev.map((c) =>
            c.reference === reference ? res.data!.complaint : c
          )
        );
        showToast('Reply added');
      }
    },
    [showToast]
  );

  const refreshUser = useCallback(async () => {
    const meRes = await apiFetch<{ user: CustomerAccount | null }>('/me');
    if (meRes.ok && meRes.data?.user) {
      setUser(meRes.data.user);
      await refreshAccountData();
    }
  }, [refreshAccountData]);

  const value: AuthContextValue = {
    user,
    authReady,
    categories,
    products,
    storeSettings,
    isOnline,
    sessionExpiredNotice,
    catalogError,
    wishlistIds,
    orders,
    transactions,
    complaints,
    toastMessage,
    guestPrefill,
    returnToHash,
    showToast,
    dismissToast,
    clearSessionExpiredNotice,
    setReturnToHash,
    setGuestPrefill,
    refreshCatalog,
    refreshStoreConfig,
    refreshAccountData,
    refreshUser,
    registerAccount,
    loginAccount,
    logout,
    logoutAllDevices,
    updateProfile,
    confirmPendingEmail,
    addOrUpdateAddress,
    deleteAddress,
    setDefaultAddress,
    changePassword,
    updateNotifications,
    deleteAccount,
    toggleWishlist,
    isInWishlist,
    validatePromoCode,
    validateCheckout,
    verifyCheckoutOrder,
    recordAbandonedTransaction,
    recordFailedTransaction,
    requestOrderCancellation,
    uploadComplaintPhoto,
    submitComplaint,
    replyToComplaint,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
