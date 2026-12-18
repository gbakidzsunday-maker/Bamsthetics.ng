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
  paystackPublicKey:
    (import.meta.env.VITE_PAYSTACK_PUBLIC_KEY as string | undefined)?.trim() || '',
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
    'Full refund including item cost; Paystack processing fee is non-refundable unless the item arrived faulty or wrong.',
  legalLastUpdated: '1 December 2026',
  paystackFeeInfoNote:
    'This fee is charged by Paystack, our payment provider, to process your payment.',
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

export const CATEGORIES: Category[] = [
  {
    slug: 'bags-totes',
    name: 'Bags & Totes',
    description:
      'Structured mini totes, satin-ribbon handbags, and everyday carryalls tailored for brunch, campus, and workdays.',
    image: '/src/assets/images/product_blush_tote_1796988962196.jpg',
    productCount: 4,
  },
  {
    slug: 'bottles-tumblers',
    name: 'Bottles & Tumblers',
    description:
      'Double-wall insulated tumblers and leakproof daily sippers in blush and raspberry matte finishes.',
    image: '/src/assets/images/product_berry_tumbler_1796988962037.jpg',
    productCount: 4,
  },
  {
    slug: 'mini-books',
    name: 'Mini Books',
    description:
      'Clothbound pocket journals and gold-edged notebooks made to tuck neatly into your tote.',
    image: '/src/assets/images/product_mini_books_1796988963773.jpg',
    productCount: 4,
  },
  {
    slug: 'purses-pouches',
    name: 'Purses & Pouches',
    description:
      'Quilted vanity cases, cosmetic zip pouches, and slim snap cardholders with brushed gold clasps.',
    image: '/src/assets/images/product_quilted_purse_1796988964206.jpg',
    productCount: 4,
  },
  {
    slug: 'cute-accessories',
    name: 'Cute Accessories',
    description:
      'Pearlescent hair claw clips, silk bow scrunchies, and dainty gold charms that finish every outfit.',
    image: '/src/assets/images/product_claw_jewelry_1796988963551.jpg',
    productCount: 4,
  },
];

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

export const PRODUCTS: Product[] = [
  {
    id: 'satin-bow-mini-tote',
    name: 'Satin Bow Mini Tote',
    categorySlug: 'bags-totes',
    priceNaira: 18500,
    image: '/src/assets/images/product_blush_tote_1796988962196.jpg',
    secondaryImage: '/src/assets/images/hero_bamsthetics_collection_1796988961552.jpg',
    shortNote: 'Structured blush vegan leather with satin handle ribbon',
    description:
      'Our signature structured mini tote crafted in pebbled blush vegan leather with brushed gold feet, top zip closure, and a removable satin bow ribbon. Fits your phone, mini book, lip glosses, and card purse comfortably.',
    variants: ['Blush Ribbon', 'Berry Ribbon', 'Petal Cream'],
    variantLabel: 'Finish',
    statusNote: 'Best Seller',
    dimensions: '22cm × 18cm × 10cm · Detachable crossbody strap included',
    featured: true,
    inStock: true,
  },
  {
    id: 'berry-insulated-tumbler',
    name: 'Berry Insulated Tumbler (40oz)',
    categorySlug: 'bottles-tumblers',
    priceNaira: 16500,
    image: '/src/assets/images/product_berry_tumbler_1796988962037.jpg',
    secondaryImage: '/src/assets/images/hero_bamsthetics_collection_1796988961552.jpg',
    shortNote: 'Double-wall stainless steel with handle & matching straw',
    description:
      'Keep water ice-cold for up to 18 hours through Abeokuta afternoons. Powder-coated in matte raspberry pink with an ergonomic comfort handle, stainless rim, and reusable colour-matched straw.',
    variants: ['Raspberry Matte', 'Soft Blush'],
    variantLabel: 'Colour',
    statusNote: 'Best Seller',
    dimensions: '40oz (1.18L) · Cup-holder tapered base',
    featured: true,
    inStock: true,
  },
  {
    id: 'clothbound-mini-journal-duo',
    name: 'Clothbound Mini Journal Duo',
    categorySlug: 'mini-books',
    priceNaira: 7500,
    image: '/src/assets/images/product_mini_books_1796988963773.jpg',
    secondaryImage: '/src/assets/images/hero_bamsthetics_collection_1796988961552.jpg',
    shortNote: 'Set of 2 pocket hardcover books with gold foil edges',
    description:
      'Two pocket-sized linen hardcover books in pale blush and deep raspberry, finished with gilt page edges, 160gsm bleed-proof cream paper, and satin ribbon bookmarks. Ideal for daily gratitude, lecture notes, or purse sketches.',
    variants: ['Blush & Berry Duo', 'Twin Blush Set', 'Twin Berry Set'],
    variantLabel: 'Edition',
    statusNote: 'Best Seller',
    dimensions: 'A6 (10.5cm × 14.8cm) · 160 pages each',
    featured: true,
    inStock: true,
  },
  {
    id: 'quilted-berry-vanity-purse',
    name: 'Quilted Berry Vanity Case',
    categorySlug: 'purses-pouches',
    priceNaira: 19500,
    image: '/src/assets/images/product_quilted_purse_1796988964206.jpg',
    secondaryImage: '/src/assets/images/hero_bamsthetics_collection_1796988961552.jpg',
    shortNote: 'Diamond-quilted zip vanity bag with gold hardware',
    description:
      'Plush diamond quilting in rich raspberry-pink with dual gold zip pulls, top carry handle, and wipe-clean satin lining. Holds full-size skincare minis, makeup brushes, and travel essentials without losing its shape.',
    variants: ['Raspberry Pink', 'Blush Pink'],
    variantLabel: 'Shade',
    statusNote: 'Best Seller',
    dimensions: '20cm × 13cm × 11cm',
    featured: true,
    inStock: true,
  },
  {
    id: 'pearl-claw-scrunchie-set',
    name: 'Pearl Claw & Silk Bow Set',
    categorySlug: 'cute-accessories',
    priceNaira: 6800,
    image: '/src/assets/images/product_claw_jewelry_1796988963551.jpg',
    secondaryImage: '/src/assets/images/hero_bamsthetics_collection_1796988961552.jpg',
    shortNote: 'Acetate claw clip, satin bow scrunchie & heart keychain',
    description:
      'A three-piece girly upgrade for your dressing table and bag: a strong-grip pearlescent blush acetate claw clip, an oversized dusty-rose satin bow scrunchie, and a dainty gold-toned heart keyring.',
    variants: ['Pearl Blush Set', 'Deep Rose Set'],
    variantLabel: 'Palette',
    statusNote: 'Best Seller',
    dimensions: '11cm claw clip · Gift box ready',
    featured: true,
    inStock: true,
  },
  {
    id: 'everyday-structured-carryall',
    name: 'Everyday Structured Carryall',
    categorySlug: 'bags-totes',
    priceNaira: 24000,
    image: '/src/assets/images/hero_bamsthetics_collection_1796988961552.jpg',
    secondaryImage: '/src/assets/images/product_blush_tote_1796988962196.jpg',
    shortNote: 'Spacious top-handle tote for work, class & weekend outings',
    description:
      'Clean architectural lines with soft rolled top handles, magnetic snap pocket, and structured interior dividers. Big enough for an iPad Mini, your mini journal, tumbler, and touch-up pouch.',
    variants: ['Petal Blush', 'Warm Rosewood'],
    variantLabel: 'Colour',
    statusNote: 'In Stock',
    dimensions: '29cm × 22cm × 12cm',
    featured: true,
    inStock: true,
  },
  {
    id: 'daily-sipper-bottle-500',
    name: 'Matte Berry Daily Sipper (500ml)',
    categorySlug: 'bottles-tumblers',
    priceNaira: 14000,
    image: '/src/assets/images/hero_bamsthetics_collection_1796988961552.jpg',
    secondaryImage: '/src/assets/images/product_berry_tumbler_1796988962037.jpg',
    shortNote: 'Slim handbag-friendly bottle with brushed gold ring',
    description:
      'Designed specifically to slip upright inside medium totes without condensation. Features a leak-seal twist cap with a brushed gold accent rim and smooth sipping straw.',
    variants: ['Raspberry', 'Blush Pink'],
    variantLabel: 'Shade',
    statusNote: 'New Arrival',
    dimensions: '500ml · Leakproof silicone seal',
    inStock: true,
  },
  {
    id: 'pocket-notes-book',
    name: 'Linen Pocket Notes Book',
    categorySlug: 'mini-books',
    priceNaira: 5200,
    image: '/src/assets/images/hero_bamsthetics_collection_1796988961552.jpg',
    secondaryImage: '/src/assets/images/product_mini_books_1796988963773.jpg',
    shortNote: 'Minimalist botanical foil-stamped hardcover mini book',
    description:
      'An understated neutral-linen pocket notebook stamped with delicate gold florals. Lays flat at 180 degrees for effortless writing at your desk or in a café.',
    variants: ['Natural Linen', 'Petal Blush'],
    variantLabel: 'Cover',
    statusNote: 'New Arrival',
    dimensions: 'A6 · 140 lined cream pages',
    inStock: true,
  },
  {
    id: 'chevron-snap-card-purse',
    name: 'Chevron Snap Card Purse',
    categorySlug: 'purses-pouches',
    priceNaira: 8500,
    image: '/src/assets/images/product_quilted_purse_1796988964206.jpg',
    secondaryImage: '/src/assets/images/hero_bamsthetics_collection_1796988961552.jpg',
    shortNote: 'Slim 6-slot cardholder with gold snap tab',
    description:
      'Fits effortlessly into mini bags and jacket pockets. Crafted with stitched chevron quilting, six exterior card slots, a central folded-note compartment, and a secure gold button strap.',
    variants: ['Blush Pink', 'Raspberry Pink'],
    variantLabel: 'Colour',
    statusNote: 'New Arrival',
    dimensions: '11cm × 8.5cm',
    inStock: true,
  },
  {
    id: 'pearl-bar-hair-clips',
    name: 'Faux Pearl Hair Claw Duo',
    categorySlug: 'cute-accessories',
    priceNaira: 4900,
    image: '/src/assets/images/product_claw_jewelry_1796988963551.jpg',
    secondaryImage: '/src/assets/images/hero_bamsthetics_collection_1796988961552.jpg',
    shortNote: 'Large & mini gold claw clips set with luminous pearls',
    description:
      'One full-size updo claw and one half-up mini claw crafted in polished gold alloy lined with graduated ivory pearls. Gentle spring tension holds thick or braided hair comfortably.',
    variants: ['Ivory Pearl / Gold'],
    variantLabel: 'Finish',
    statusNote: 'New Arrival',
    dimensions: '10.5cm & 5.5cm pair',
    inStock: true,
  },
  {
    id: 'petal-ruched-shoulder-bag',
    name: 'Petal Ruched Shoulder Bag',
    categorySlug: 'bags-totes',
    priceNaira: 16800,
    image: '/src/assets/images/product_blush_tote_1796988962196.jpg',
    secondaryImage: '/src/assets/images/hero_bamsthetics_collection_1796988961552.jpg',
    shortNote: 'Soft gathered crescent shoulder bag with gold chain detail',
    description:
      'A chic underarm shoulder bag in butter-soft blush faux leather with gentle ruching, secure zip top, and an optional gold curb-chain accent strap.',
    variants: ['Soft Blush', 'Rosewood Berry'],
    variantLabel: 'Shade',
    statusNote: 'In Stock',
    dimensions: '24cm × 14cm × 7cm',
    inStock: true,
  },
  {
    id: 'berry-glass-straw-cup',
    name: 'Ribbed Blush Iced Coffee Cup',
    categorySlug: 'bottles-tumblers',
    priceNaira: 9800,
    image: '/src/assets/images/product_berry_tumbler_1796988962037.jpg',
    secondaryImage: '/src/assets/images/hero_bamsthetics_collection_1796988961552.jpg',
    shortNote: 'Borosilicate ribbed cup with bamboo lid & glass straw',
    description:
      'Aesthetic fluted iced-coffee and matcha cup in tinted blush glass, complete with a spill-resistant silicone sleeve and reusable angled straw.',
    variants: ['Tinted Blush', 'Berry Frost'],
    variantLabel: 'Tint',
    statusNote: 'In Stock',
    dimensions: '480ml · Fits car cup holders',
    inStock: true,
  },
  {
    id: 'gratitude-ribbon-mini-book',
    name: 'Satin Ribbon Gratitude Mini Book',
    categorySlug: 'mini-books',
    priceNaira: 6200,
    image: '/src/assets/images/product_mini_books_1796988963773.jpg',
    secondaryImage: '/src/assets/images/hero_bamsthetics_collection_1796988961552.jpg',
    shortNote: 'Soft-touch hardcover daily reflection mini notebook',
    description:
      'Prompted morning and evening pages bound in dusty-rose linen with a grosgrain tie closure and thick archival paper.',
    variants: ['Dusty Rose', 'Petal Cream'],
    variantLabel: 'Cover',
    statusNote: 'In Stock',
    dimensions: 'A6 · 180 guided pages',
    inStock: true,
  },
  {
    id: 'berry-mirror-lip-pouch',
    name: 'Heart Mirror Lip Gloss Pouch',
    categorySlug: 'purses-pouches',
    priceNaira: 7900,
    image: '/src/assets/images/product_quilted_purse_1796988964206.jpg',
    secondaryImage: '/src/assets/images/hero_bamsthetics_collection_1796988961552.jpg',
    shortNote: 'Compact zip pouch with built-in vanity mirror & charm',
    description:
      'Sized for lip oils, pressed powder, and keys, with a clear pocket mirror tucked neatly inside the quilted lid.',
    variants: ['Berry Quilted', 'Blush Quilted'],
    variantLabel: 'Colour',
    statusNote: 'In Stock',
    dimensions: '13cm × 9.5cm × 4.5cm',
    inStock: true,
  },
  {
    id: 'silk-bow-earring-trio',
    name: 'Blush Silk Bow & Stud Trio',
    categorySlug: 'cute-accessories',
    priceNaira: 5600,
    image: '/src/assets/images/product_claw_jewelry_1796988963551.jpg',
    secondaryImage: '/src/assets/images/hero_bamsthetics_collection_1796988961552.jpg',
    shortNote: 'Two satin hair bows paired with faux-pearl huggie hoops',
    description:
      'Coordinated everyday hair bows on alligator clips paired with lightweight gold-plated faux pearl studs in a keepsake pink box.',
    variants: ['Blush Silk', 'Raspberry Velvet'],
    variantLabel: 'Fabric',
    statusNote: 'In Stock',
    dimensions: 'Gift box included',
    inStock: true,
  },
  {
    id: 'campus-quilted-laptop-tote',
    name: 'Quilted Campus Tote (14")',
    categorySlug: 'bags-totes',
    priceNaira: 26500,
    image: '/src/assets/images/product_blush_tote_1796988962196.jpg',
    secondaryImage: '/src/assets/images/hero_bamsthetics_collection_1796988961552.jpg',
    shortNote: 'Padded laptop sleeve tote with bottle pocket inside',
    description:
      'Built for lectures, café study dates, and clinic rotations. Features a cushioned 14-inch laptop divider, side tumbler holder, and sturdy stitched straps.',
    variants: ['Blush Nylon', 'Berry Trim'],
    variantLabel: 'Colour',
    statusNote: 'In Stock',
    dimensions: '36cm × 27cm × 13cm',
    inStock: true,
  },
  {
    id: 'pastel-gym-flask-750',
    name: 'Pastel Loop Cap Flask (750ml)',
    categorySlug: 'bottles-tumblers',
    priceNaira: 13200,
    image: '/src/assets/images/product_berry_tumbler_1796988962037.jpg',
    secondaryImage: '/src/assets/images/hero_bamsthetics_collection_1796988961552.jpg',
    shortNote: 'Wide-mouth insulated bottle with carry-ring lid',
    description:
      'Powder-coated matte finish with an easy-carry silicone loop cap and zero metallic aftertaste.',
    variants: ['Petal Pink', 'Deep Berry'],
    variantLabel: 'Finish',
    statusNote: 'In Stock',
    dimensions: '750ml · BPA-free lid',
    inStock: true,
  },
  {
    id: 'weekly-desk-pad-book',
    name: 'Blush Gilded Mini Planner',
    categorySlug: 'mini-books',
    priceNaira: 6900,
    image: '/src/assets/images/product_mini_books_1796988963773.jpg',
    secondaryImage: '/src/assets/images/hero_bamsthetics_collection_1796988961552.jpg',
    shortNote: 'Undated 6-month purse planner with sticker tab sheet',
    description:
      'Plan lectures, orders, and self-care days on smooth 140gsm ivory spreads with monthly overviews and pocket folder.',
    variants: ['Blush Foil', 'Berry Foil'],
    variantLabel: 'Cover',
    statusNote: 'In Stock',
    dimensions: 'A6 · Includes 2 sticker sheets',
    inStock: true,
  },
  {
    id: 'ribbon-drawstring-pouch',
    name: 'Satin Ribbon Jewellery Roll',
    categorySlug: 'purses-pouches',
    priceNaira: 11200,
    image: '/src/assets/images/product_quilted_purse_1796988964206.jpg',
    secondaryImage: '/src/assets/images/hero_bamsthetics_collection_1796988961552.jpg',
    shortNote: 'Tangle-free padded travel organizer for rings & chains',
    description:
      'Velvet-lined travel pouch with ring bar, earring tab, and zipped necklace pockets so delicate pieces never tangle in transit.',
    variants: ['Petal Velvet', 'Raspberry Velvet'],
    variantLabel: 'Lining',
    statusNote: 'In Stock',
    dimensions: '15cm × 10cm × 5cm',
    inStock: true,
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

export function getCategoryBySlug(slug: string, list: Category[] = CATEGORIES): Category | undefined {
  return list.find((c) => c.slug === slug);
}

export function getProductById(id: string, list: Product[] = PRODUCTS): Product | undefined {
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
