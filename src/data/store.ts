export interface Category {
  id?: string;
  slug: string;
  name: string;
  description: string;
  image?: string;
  visible?: boolean;
  showWhenEmpty?: boolean;
  sortOrder?: number;
  productCount?: number;
}

export interface ProductOptionGroup {
  name: string;
  values: string[];
}

export interface ProductOptionVariant {
  id: string;
  options: Record<string, string>;
  priceNaira?: number;
  stock: number;
  image?: string;
}

export interface Product {
  id: string;
  name: string;
  categorySlug: string;
  weightGrams?: number;
  categories?: string[];
  priceNaira: number;
  image: string;
  images?: string[];
  secondaryImage?: string;
  shortNote: string;
  description: string;
  variants?: string[];
  variantStock?: Record<string, number>;
  variantLabel?: string;
  options?: ProductOptionGroup[];
  optionVariants?: ProductOptionVariant[];
  stock?: number;
  soldOut?: boolean;
  ratingAverage?: number;
  ratingCount?: number;
  statusNote: string;
  dimensions?: string;
  featured?: boolean;
  inStock?: boolean;
  visible?: boolean;
  createdAt?: string;
}

export interface DeliveryZone {
  id: string;
  name: string;
  area: string;
  feeNaira: number;
  eta: string;
  requiresAddress: boolean;
}

export interface CartItem {
  productId: string;
  variant: string;
  variantId?: string;
  quantity: number;
}

export type OrderStatus =
  | 'Pending payment'
  | 'Paid'
  | 'Processing'
  | 'Shipped'
  | 'Ready for pickup'
  | 'Delivered'
  | 'Cancelled'
  | 'Refunded';

export type TransactionStatus = 'Successful' | 'Failed' | 'Abandoned' | 'Refunded';

export type ComplaintStatus =
  | 'Received'
  | 'In review'
  | 'Awaiting your reply'
  | 'Resolved'
  | 'Closed';

export interface HomeAddress {
  street: string;
  landmark: string;
  city: string;
  state: string;
}

export interface SavedAddress {
  id: string;
  label: string;
  recipientName: string;
  recipientPhone: string;
  street: string;
  landmark: string;
  city: string;
  state: string;
  isDefault: boolean;
}

export interface CustomerAccount {
  id: string;
  fullName: string;
  email: string;
  pendingEmail?: string;
  phone: string;
  homeAddress?: HomeAddress;
  addresses: SavedAddress[];
  wishlist: string[];
  notifications: {
    orderUpdates: boolean;
    offersAndArrivals: boolean;
  };
  createdAt: string;
}

export interface OrderTimelineStep {
  label: string;
  completed: boolean;
  date?: string;
  note?: string;
}

export interface OrderShippingDetails {
  courier: string;
  trackingNote: string;
  shippedAt?: string;
  deliveredAt?: string;
}

export interface OrderStatusHistoryEntry {
  id: string;
  fromStatus: string;
  toStatus: string;
  changedBy: string;
  reason?: string;
  publicMessage?: string;
  emailSent: boolean;
  createdAt: string;
}

export interface OrderPrivateNote {
  id: string;
  author: string;
  text: string;
  createdAt: string;
}

export interface OrderRecord {
  orderNumber: string;
  shippingWeightGrams?: number;
  reference: string;
  userId?: string;
  createdAt: string;
  status: OrderStatus;
  customerName: string;
  email: string;
  phone: string;
  recipientName?: string;
  recipientPhone?: string;
  deliveryZoneName: string;
  address: string;
  note: string;
  items: Array<{
    productId: string;
    name: string;
    variant: string;
    quantity: number;
    unitPriceNaira: number;
    lineTotalNaira: number;
    image?: string;
  }>;
  subtotalNaira: number;
  discountCode?: string;
  discountNaira?: number;
  deliveryFeeNaira: number;
  paystackFeeNaira: number;
  processing_fee?: number;
  refundedNaira?: number;
  totalNaira: number;
  channel: string;
  paystackVerified?: boolean;
  shippingDetails?: OrderShippingDetails;
  statusHistory?: OrderStatusHistoryEntry[];
  privateNotes?: OrderPrivateNote[];
  timeline?: OrderTimelineStep[];
  emailLog?: Array<{
    status: string;
    deliveryStatus?: 'Sent' | 'Queued' | 'Failed';
    attempts?: number;
    sentAt: string;
    subject: string;
    message?: string;
  }>;
}

export interface DiscountCodeRecord {
  code: string;
  type: 'percent' | 'fixed' | 'free_delivery';
  value: number;
  freeDelivery?: boolean;
  minSubtotalNaira: number;
  startsAt?: string;
  endsAt?: string;
  maxUses?: number;
  oneUsePerCustomer?: boolean;
  usedByEmails?: string[];
  label: string;
  active: boolean;
  usesCount: number;
  createdAt: string;
}

export interface ReviewRecord {
  id: string;
  productId: string;
  productName: string;
  authorName: string;
  orderNumber?: string;
  rating: number;
  text: string;
  photos?: string[];
  status: 'Pending' | 'Approved' | 'Hidden';
  reply?: string;
  createdAt: string;
}

export interface NewsletterSubscriber {
  id: string;
  email: string;
  unsubscribed?: boolean;
  createdAt: string;
}

export interface StoreSettings {
  announcementBanner: string;
  holidayMode: boolean;
  holidayMessage: string;
  contactEmail: string;
  whatsappNumber: string;
  instagramHandle: string;
  complaintReplyEstimate: string;
  deliveryZones: DeliveryZone[];
  ownerTwoStepEnabled: boolean;
  lowStockThreshold?: number;
  customerPaysFee?: boolean;
  paystackFeePercent?: number;
  paystackFeeFlat?: number;
  paystackFeeFlatWaivedBelow?: number;
  paystackFeeCap?: number;
  paystackFeeInfoNote?: string;
  returnWindowDays?: number;
  faultReportHours?: number;
  refundApprovalDays?: number;
  nonReturnableItems?: string;
  refundProcessingFee?: string;
  legalLastUpdated?: string;
  gaMeasurementId?: string;
  metaPixelId?: string;
}

export interface OutboundEmailRecord {
  id: string;
  type: string;
  to: string;
  from: string;
  subject: string;
  text: string;
  html: string;
  status: 'Sent' | 'Failed';
  sentAt: string;
}

export interface ActivityLogEntry {
  id: string;
  actorName: string;
  actorEmail: string;
  actorRole: 'owner' | 'staff';
  action: string;
  target: string;
  details: string;
  createdAt: string;
}

export interface AdminUserAccount {
  id: string;
  name: string;
  email: string;
  role: 'owner' | 'staff';
  active: boolean;
  createdAt: string;
}

export interface TransactionRecord {
  id: string;
  reference: string;
  orderNumber: string;
  userId?: string;
  email: string;
  createdAt: string;
  method: 'Card' | 'Bank Transfer' | 'USSD';
  amountNaira: number;
  processing_fee?: number;
  discountNaira?: number;
  status: TransactionStatus;
}

export interface ComplaintMessage {
  id: string;
  sender: 'customer' | 'shop';
  senderName: string;
  text: string;
  photos?: string[];
  createdAt: string;
}

export interface ComplaintRecord {
  reference: string;
  userId?: string;
  email: string;
  phone: string;
  problemType:
    | 'Order not received'
    | 'Wrong or damaged item'
    | 'Delivery delay'
    | 'Payment problem'
    | 'Refund request'
    | 'Other';
  orderNumber: string;
  status: ComplaintStatus;
  createdAt: string;
  messages: ComplaintMessage[];
}

export const NIGERIAN_STATES: string[] = [
  'Ogun',
  'Lagos',
  'Oyo',
  'FCT Abuja',
  'Rivers',
  'Abia',
  'Adamawa',
  'Akwa Ibom',
  'Anambra',
  'Bauchi',
  'Bayelsa',
  'Benue',
  'Borno',
  'Cross River',
  'Delta',
  'Ebonyi',
  'Edo',
  'Ekiti',
  'Enugu',
  'Gombe',
  'Imo',
  'Jigawa',
  'Kaduna',
  'Kano',
  'Katsina',
  'Kebbi',
  'Kogi',
  'Kwara',
  'Nasarawa',
  'Niger',
  'Ondo',
  'Osun',
  'Plateau',
  'Sokoto',
  'Taraba',
  'Yobe',
  'Zamfara',
];

export const CONFIG = {
  // Base URL of the FastAPI backend. Set VITE_API_BASE_URL in .env.local.
  // Paths below (e.g. '/products') are appended to this value.
  API_BASE_URL:
    (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim().replace(/\/+$/, '') ||
    'http://localhost:8000',
  brandName: 'Bamsthetics.ng',
  domain: 'bamsthetics.ng',
  brandSubtitle: 'Girly Aesthetics',
  tagline: 'Pretty things for pretty lives',
  location: 'Abeokuta, Ogun State',
  instagramHandle: '@bamsthetics.ng',
  instagramUrl: 'https://instagram.com/bamsthetics.ng',
  whatsappNumber: '+234 800 000 0000',
  whatsappDigitsOnly: '2348000000000',
  whatsappUrl: 'https://wa.me/2348000000000',
  contactEmail: 'hello@bamsthetics.ng',
  replyHours: 'Monday – Saturday, 9:00 AM – 6:00 PM WAT',
  complaintReplyEstimate: 'within 1 business day (Mon–Sat, 9 AM – 6 PM WAT)',
  currencySymbol: '₦',
  flutterwavePublicKey:
    (import.meta.env.VITE_FLUTTERWAVE_PUBLIC_KEY as string | undefined)?.trim() || '',
  gaMeasurementId:
    (import.meta.env.VITE_GA_MEASUREMENT_ID as string | undefined)?.trim() || '',
  metaPixelId:
    (import.meta.env.VITE_META_PIXEL_ID as string | undefined)?.trim() || '',
  lowStockThreshold: 3,
  customerPaysFee: true,
  paystackFeePercent: 0.015,
  paystackFeeFlat: 100,
  paystackFeeFlatWaivedBelow: 2500,
  paystackFeeCap: 2000,
  paystackFeeRate: 0.015,
  paystackFlatFeeNaira: 100,
  paystackFlatWaiverThresholdNaira: 2500,
  paystackFeeCapNaira: 2000,
  returnWindowDays: 3,
  faultReportHours: 48,
  refundApprovalDays: 2,
  nonReturnableItems:
    'Opened cosmetics, hair accessories worn on hair, and custom gift sets',
  refundProcessingFee:
    'Full refund including item cost; Flutterwave processing fee is non-refundable unless the item arrived faulty or wrong.',
  legalLastUpdated: '1 December 2026',
  paystackFeeInfoNote:
    'This fee is charged by Flutterwave, our payment provider, to process your payment.',
};

export interface ApiFetchOptions extends RequestInit {
  timeoutMs?: number;
  suppressSessionEvent?: boolean;
}

export async function apiFetch<T>(
  path: string,
  init: ApiFetchOptions = {}
): Promise<{
  ok: boolean;
  status: number;
  data?: T;
  error?: string;
  timedOut?: boolean;
  isOffline?: boolean;
  isServerError?: boolean;
}> {
  const { timeoutMs = 15000, suppressSessionEvent = false, ...fetchInit } = init;
  const headers = new Headers(fetchInit.headers);
  headers.set('X-Requested-With', 'XMLHttpRequest');
  if (typeof fetchInit.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      ok: false,
      status: 0,
      isOffline: true,
      error: "You're offline. Your cart is saved.",
    };
  }

  const controller = new AbortController();
  const timeoutHandle =
    timeoutMs > 0 ? setTimeout(() => controller.abort(), timeoutMs) : undefined;

  if (fetchInit.signal) {
    if (fetchInit.signal.aborted) {
      controller.abort();
    } else {
      fetchInit.signal.addEventListener('abort', () => controller.abort(), { once: true });
    }
  }

  try {
    const res = await fetch(`${CONFIG.API_BASE_URL}${path}`, {
      ...fetchInit,
      headers,
      credentials: 'include',
      signal: controller.signal,
    });
    const text = await res.text();
    let parsed: Record<string, unknown> | undefined;
    try {
      parsed = text ? (JSON.parse(text) as Record<string, unknown>) : undefined;
    } catch {
      parsed = undefined;
    }

    if (!res.ok) {
      if (
        res.status === 401 &&
        !suppressSessionEvent &&
        (path.startsWith('/me') || path.startsWith('/auth/logout')) &&
        typeof window !== 'undefined'
      ) {
        window.dispatchEvent(new CustomEvent('bamsthetics:session-expired'));
      }
      if (res.status >= 500) {
        return {
          ok: false,
          status: res.status,
          isServerError: true,
          error: 'Something went wrong on our side. Please try again in a moment.',
        };
      }
      return {
        ok: false,
        status: res.status,
        error:
          (typeof parsed?.error === 'string' && parsed.error) ||
          `Request failed (${res.status})`,
      };
    }

    return { ok: true, status: res.status, data: parsed as T };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return {
        ok: false,
        status: 408,
        timedOut: true,
        error: 'This is taking longer than usual.',
      };
    }
    const offlineNow = typeof navigator !== 'undefined' && navigator.onLine === false;
    return {
      ok: false,
      status: 0,
      isOffline: offlineNow,
      error: offlineNow
        ? "You're offline. Your cart is saved."
        : 'Unable to reach the server. Please check your connection.',
    };
  } finally {
    if (timeoutHandle) clearTimeout(timeoutHandle);
  }
}

export const IMAGE_UPLOAD_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const IMAGE_UPLOAD_MAX_BYTES = 5 * 1024 * 1024;

/**
 * Uploads one image from the admin area to the backend, which stores it in
 * Supabase Storage and returns its public URL as `data.url`.
 */
export async function uploadAdminImage(
  file: File,
  folder: 'products' | 'categories' | 'variants'
): Promise<{ ok: boolean; data?: { url: string }; error?: string }> {
  if (!IMAGE_UPLOAD_TYPES.includes(file.type)) {
    return { ok: false, error: 'Only JPG, PNG or WebP images are allowed.' };
  }
  if (file.size > IMAGE_UPLOAD_MAX_BYTES) {
    return { ok: false, error: `${file.name} is larger than 5 MB.` };
  }
  const form = new FormData();
  form.append('file', file);
  form.append('folder', folder);
  const res = await apiFetch<{ url: string }>('/admin/uploads/images', {
    method: 'POST',
    body: form,
  });
  if (!res.ok || !res.data?.url) {
    return { ok: false, error: res.error ?? 'Upload failed. Please try again.' };
  }
  return { ok: true, data: { url: res.data.url } };
}

export const DELIVERY_ZONES: DeliveryZone[] = [
  {
    id: 'abeokuta-pickup',
    name: 'Abeokuta Studio Pickup',
    area: 'Ibara / Oke-Ilewo, Abeokuta',
    feeNaira: 0,
    eta: 'Ready same day (Mon–Sat)',
    requiresAddress: false,
  },
  {
    id: 'abeokuta-doorstep',
    name: 'Within Abeokuta',
    area: 'All Abeokuta neighbourhoods (Camp, Adigbe, Panseke, Laderin, Ibara)',
    feeNaira: 1500,
    eta: 'Same day or next morning',
    requiresAddress: true,
  },
  {
    id: 'ogun-express',
    name: 'Ogun State Express',
    area: 'Sagamu, Ijebu-Ode, Ota & Ifo',
    feeNaira: 2500,
    eta: '1–2 working days',
    requiresAddress: true,
  },
  {
    id: 'lagos-ibadan',
    name: 'Lagos & Ibadan Dispatch',
    area: 'Mainland, Island, Lekki & Ibadan',
    feeNaira: 3500,
    eta: '1–3 working days',
    requiresAddress: true,
  },
  {
    id: 'nationwide-waybill',
    name: 'Other states (Nationwide)',
    area: 'Abuja, Port Harcourt, Enugu, Benin & other states',
    feeNaira: 4500,
    eta: '2–4 working days',
    requiresAddress: true,
  },
];

export function formatNaira(amount: number): string {
  return `₦${Math.round(amount).toLocaleString('en-NG')}`;
}

export function calculatePaystackFee(
  baseAmountNaira: number,
  feeCfg?: Partial<StoreSettings> | null
): number {
  if (baseAmountNaira <= 0) return 0;
  if (feeCfg && feeCfg.customerPaysFee === false) return 0;
  const rate =
    typeof feeCfg?.paystackFeePercent === 'number'
      ? feeCfg.paystackFeePercent
      : CONFIG.paystackFeeRate;
  const flat =
    typeof feeCfg?.paystackFeeFlat === 'number'
      ? feeCfg.paystackFeeFlat
      : CONFIG.paystackFlatFeeNaira;
  const threshold =
    typeof feeCfg?.paystackFeeFlatWaivedBelow === 'number'
      ? feeCfg.paystackFeeFlatWaivedBelow
      : CONFIG.paystackFlatWaiverThresholdNaira;
  const cap =
    typeof feeCfg?.paystackFeeCap === 'number'
      ? feeCfg.paystackFeeCap
      : CONFIG.paystackFeeCapNaira;

  const noFlatAmount = baseAmountNaira / (1 - rate);
  const rawAmount =
    noFlatAmount < threshold
      ? noFlatAmount
      : (baseAmountNaira + flat) / (1 - rate);
  const grossTotal = Math.min(Math.ceil(rawAmount), baseAmountNaira + cap);
  return Math.max(0, grossTotal - baseAmountNaira);
}

export function resolveDeliveryZoneForAddress(city: string, state: string): DeliveryZone {
  const normCity = city.trim().toLowerCase();
  const normState = state.trim().toLowerCase();

  if (normCity.includes('abeokuta')) {
    return DELIVERY_ZONES[1];
  }
  if (normState === 'ogun') {
    return DELIVERY_ZONES[2];
  }
  if (normState === 'lagos' || normState === 'oyo') {
    return DELIVERY_ZONES[3];
  }
  return DELIVERY_ZONES[4];
}

export function isValidNigerianPhone(phone: string): boolean {
  const cleaned = phone.replace(/[\s()-]/g, '');
  return /^0[789]\d{9}$/.test(cleaned) || /^\+234[789]\d{9}$/.test(cleaned);
}

export function getCategoryBySlug(slug: string, list: Category[]): Category | undefined {
  return list.find((c) => c.slug === slug);
}

export function getProductById(id: string, list: Product[]): Product | undefined {
  return list.find((p) => p.id === id);
}

export function formatOptionVariantLabel(options: Record<string, string>): string {
  return Object.values(options).filter(Boolean).join(' · ') || 'Standard';
}

export function getProductAvailableStock(product: Product, variantNameOrId?: string): number {
  if (product.soldOut || product.inStock === false) return 0;

  if (product.optionVariants && product.optionVariants.length > 0) {
    if (variantNameOrId) {
      const matched = product.optionVariants.find(
        (v) => v.id === variantNameOrId || formatOptionVariantLabel(v.options) === variantNameOrId
      );
      if (matched) return Math.max(0, Number(matched.stock || 0));
    }
    return product.optionVariants.reduce((sum, v) => sum + Math.max(0, Number(v.stock || 0)), 0);
  }

  if (product.variantStock && Object.keys(product.variantStock).length > 0) {
    if (variantNameOrId && typeof product.variantStock[variantNameOrId] === 'number') {
      return Math.max(0, Number(product.variantStock[variantNameOrId]));
    }
    return Object.values(product.variantStock).reduce((sum, n) => sum + Math.max(0, Number(n || 0)), 0);
  }

  if (typeof product.stock === 'number') {
    return Math.max(0, product.stock);
  }
  return 12;
}

export function isProductSoldOut(product: Product): boolean {
  return Boolean(product.soldOut || product.inStock === false || getProductAvailableStock(product) <= 0);
}

export function resolveProductUnitPrice(product: Product, variantNameOrId?: string): number {
  if (variantNameOrId && product.optionVariants && product.optionVariants.length > 0) {
    const matched = product.optionVariants.find(
      (v) => v.id === variantNameOrId || formatOptionVariantLabel(v.options) === variantNameOrId
    );
    if (matched && typeof matched.priceNaira === 'number' && matched.priceNaira > 0) {
      return matched.priceNaira;
    }
  }
  return product.priceNaira;
}

export function formatReviewerDisplayName(fullName: string): string {
  const cleaned = fullName.trim().replace(/\s+/g, ' ');
  if (!cleaned) return 'Verified Buyer';
  const parts = cleaned.split(' ');
  if (parts.length === 1) return parts[0];
  const first = parts[0];
  const lastInitial = parts[parts.length - 1].charAt(0).toUpperCase();
  return `${first} ${lastInitial}.`;
}
