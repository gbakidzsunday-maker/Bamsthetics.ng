import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';

const PORT = Number(process.env.PORT || 3000);
const ROOT_DIR = process.cwd();
const DATA_DIR = path.resolve(ROOT_DIR, 'data');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const DB_FILE = path.resolve(DATA_DIR, 'bamsthetics-db.json');

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const SESSION_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

const USER_COOKIE = 'bam_session';
const ADMIN_COOKIE = 'bam_admin_session';

/* -------------------------------------------------------------------------- */
/* Domain Types & Initial Seed Data                                           */
/* -------------------------------------------------------------------------- */

interface HomeAddress {
  street: string;
  landmark: string;
  city: string;
  state: string;
}

interface SavedAddress {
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

interface UserRecord {
  id: string;
  fullName: string;
  email: string;
  pendingEmail?: string;
  phone: string;
  passwordHash: string;
  passwordSalt: string;
  homeAddress?: HomeAddress;
  addresses: SavedAddress[];
  wishlist: string[];
  notifications: {
    orderUpdates: boolean;
    offersAndArrivals: boolean;
  };
  sessionVersion: number;
  createdAt: string;
}

interface ResetTokenRecord {
  tokenHash: string;
  userId: string;
  expiresAt: number;
  used: boolean;
}

interface CategoryRecord {
  id: string;
  slug: string;
  name: string;
  description: string;
  image: string;
  visible: boolean;
  showWhenEmpty?: boolean;
  sortOrder: number;
}

interface ProductOptionGroup {
  name: string;
  values: string[];
}

interface ProductOptionVariant {
  id: string;
  options: Record<string, string>;
  priceNaira?: number;
  stock: number;
  image?: string;
}

interface ProductRecord {
  id: string;
  name: string;
  categorySlug: string;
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
  statusNote: string;
  dimensions?: string;
  featured?: boolean;
  inStock: boolean;
  visible?: boolean;
  createdAt: string;
}

interface OrderRecord {
  orderNumber: string;
  reference: string;
  userId?: string;
  createdAt: string;
  status: string;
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
  paystackVerified: boolean;
  shippingDetails?: {
    courier: string;
    trackingNote: string;
    shippedAt?: string;
    deliveredAt?: string;
  };
  statusHistory?: Array<{
    id: string;
    fromStatus: string;
    toStatus: string;
    changedBy: string;
    reason?: string;
    publicMessage?: string;
    emailSent: boolean;
    createdAt: string;
  }>;
  privateNotes?: Array<{
    id: string;
    author: string;
    text: string;
    createdAt: string;
  }>;
  timeline: Array<{ label: string; completed: boolean; date?: string; note?: string }>;
  emailLog: Array<{
    status: string;
    deliveryStatus?: 'Sent' | 'Queued' | 'Failed';
    attempts?: number;
    sentAt: string;
    subject: string;
    message?: string;
  }>;
}

interface TransactionRecord {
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
  status: 'Successful' | 'Failed' | 'Abandoned' | 'Refunded';
}

interface ComplaintRecord {
  reference: string;
  userId?: string;
  email: string;
  phone: string;
  problemType: string;
  orderNumber: string;
  status: 'Received' | 'In review' | 'Awaiting your reply' | 'Resolved' | 'Closed';
  createdAt: string;
  messages: Array<{
    id: string;
    sender: 'customer' | 'shop';
    senderName: string;
    text: string;
    photos?: string[];
    createdAt: string;
  }>;
}

interface AdminUserRecord {
  id: string;
  name: string;
  email: string;
  role: 'owner' | 'staff';
  passwordHash: string;
  passwordSalt: string;
  active: boolean;
  createdAt: string;
}

interface DiscountCodeRecord {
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

interface ReviewRecord {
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

interface NewsletterSubscriberRecord {
  id: string;
  email: string;
  unsubscribeToken?: string;
  unsubscribed?: boolean;
  createdAt: string;
}

interface StockHoldRecord {
  reference: string;
  items: Array<{
    productId: string;
    variant: string;
    variantId?: string;
    quantity: number;
  }>;
  expiresAt: number;
}

interface StoreSettingsRecord {
  announcementBanner: string;
  holidayMode: boolean;
  holidayMessage: string;
  contactEmail: string;
  whatsappNumber: string;
  instagramHandle: string;
  complaintReplyEstimate: string;
  ownerTwoStepEnabled: boolean;
  deliveryZones: Array<{
    id: string;
    name: string;
    area: string;
    feeNaira: number;
    eta: string;
    requiresAddress: boolean;
  }>;
}

interface ActivityLogRecord {
  id: string;
  actorName: string;
  actorEmail: string;
  actorRole: 'owner' | 'staff';
  action: string;
  target: string;
  details: string;
  createdAt: string;
}

interface DatabaseSchema {
  users: UserRecord[];
  resetTokens: ResetTokenRecord[];
  categories: CategoryRecord[];
  categoryRedirects: Record<string, string>;
  products: ProductRecord[];
  orders: OrderRecord[];
  transactions: TransactionRecord[];
  complaints: ComplaintRecord[];
  adminUsers: AdminUserRecord[];
  discountCodes: DiscountCodeRecord[];
  reviews: ReviewRecord[];
  newsletter: NewsletterSubscriberRecord[];
  stockHolds: StockHoldRecord[];
  settings: StoreSettingsRecord;
  activityLog: ActivityLogRecord[];
  adminCredential?: {
    passwordHash: string;
    passwordSalt: string;
    claimedAt: string;
  };
}

const INITIAL_CATEGORIES: CategoryRecord[] = [
  {
    id: 'cat-bags-totes',
    slug: 'bags-totes',
    name: 'Bags & Totes',
    description:
      'Structured mini totes, satin-ribbon handbags, and everyday carryalls tailored for brunch, campus, and workdays.',
    image: '/src/assets/images/product_blush_tote_1796988962196.jpg',
    visible: true,
    sortOrder: 1,
  },
  {
    id: 'cat-bottles-tumblers',
    slug: 'bottles-tumblers',
    name: 'Bottles & Tumblers',
    description:
      'Double-wall insulated tumblers and leakproof daily sippers in blush and raspberry matte finishes.',
    image: '/src/assets/images/product_berry_tumbler_1796988962037.jpg',
    visible: true,
    sortOrder: 2,
  },
  {
    id: 'cat-mini-books',
    slug: 'mini-books',
    name: 'Mini Books',
    description:
      'Clothbound pocket journals and gold-edged notebooks made to tuck neatly into your tote.',
    image: '/src/assets/images/product_mini_books_1796988963773.jpg',
    visible: true,
    sortOrder: 3,
  },
  {
    id: 'cat-purses-pouches',
    slug: 'purses-pouches',
    name: 'Purses & Pouches',
    description:
      'Quilted vanity cases, cosmetic zip pouches, and slim snap cardholders with brushed gold clasps.',
    image: '/src/assets/images/product_quilted_purse_1796988964206.jpg',
    visible: true,
    sortOrder: 4,
  },
  {
    id: 'cat-cute-accessories',
    slug: 'cute-accessories',
    name: 'Cute Accessories',
    description:
      'Pearlescent hair claw clips, silk bow scrunchies, and dainty gold charms that finish every outfit.',
    image: '/src/assets/images/product_claw_jewelry_1796988963551.jpg',
    visible: true,
    sortOrder: 5,
  },
];

const INITIAL_PRODUCTS: ProductRecord[] = [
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
    createdAt: '2026-12-01T10:00:00.000Z',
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
    createdAt: '2026-12-02T10:00:00.000Z',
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
    createdAt: '2026-12-03T10:00:00.000Z',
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
    createdAt: '2026-12-04T10:00:00.000Z',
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
    createdAt: '2026-12-05T10:00:00.000Z',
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
    createdAt: '2026-12-06T10:00:00.000Z',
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
    createdAt: '2026-12-08T10:00:00.000Z',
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
    createdAt: '2026-12-09T10:00:00.000Z',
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
    createdAt: '2026-12-10T10:00:00.000Z',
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
    createdAt: '2026-12-11T01:00:00.000Z',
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
    createdAt: '2026-11-28T10:00:00.000Z',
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
    createdAt: '2026-11-27T10:00:00.000Z',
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
    createdAt: '2026-11-26T10:00:00.000Z',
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
    createdAt: '2026-11-25T10:00:00.000Z',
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
    createdAt: '2026-11-24T10:00:00.000Z',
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
    createdAt: '2026-11-23T10:00:00.000Z',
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
    createdAt: '2026-11-22T10:00:00.000Z',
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
    createdAt: '2026-11-21T10:00:00.000Z',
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
    createdAt: '2026-11-20T10:00:00.000Z',
  },
];

const INITIAL_DISCOUNT_CODES: DiscountCodeRecord[] = [
  {
    code: 'WELCOME10',
    type: 'percent',
    value: 10,
    minSubtotalNaira: 0,
    oneUsePerCustomer: true,
    usedByEmails: [],
    label: '10% off first order',
    active: true,
    usesCount: 0,
    createdAt: '2026-12-01T10:00:00.000Z',
  },
  {
    code: 'PRETTY10',
    type: 'percent',
    value: 10,
    minSubtotalNaira: 0,
    usedByEmails: [],
    label: '10% off items',
    active: true,
    usesCount: 0,
    createdAt: '2026-12-01T10:00:00.000Z',
  },
  {
    code: 'ABEOKUTA500',
    type: 'fixed',
    value: 500,
    minSubtotalNaira: 5000,
    usedByEmails: [],
    label: '₦500 studio treat',
    active: true,
    usesCount: 0,
    createdAt: '2026-12-01T10:00:00.000Z',
  },
];

const INITIAL_REVIEWS: ReviewRecord[] = [
  {
    id: 'rev-1',
    productId: 'satin-bow-mini-tote',
    productName: 'Satin Bow Mini Tote',
    authorName: 'Toluwanimi A.',
    rating: 5,
    text: 'The blush finish is so clean and holds my mini journal, lip glosses, and wallet without losing shape.',
    status: 'Approved',
    createdAt: '2026-12-04T14:20:00.000Z',
  },
  {
    id: 'rev-2',
    productId: 'berry-insulated-tumbler',
    productName: 'Berry Insulated Tumbler (40oz)',
    authorName: 'Zainab O.',
    rating: 5,
    text: 'Kept ice cold all day at FUNAAB. The raspberry shade matches the photo.',
    status: 'Pending',
    createdAt: '2026-12-09T11:10:00.000Z',
  },
];

const INITIAL_SETTINGS: StoreSettingsRecord = {
  announcementBanner: '',
  holidayMode: false,
  holidayMessage:
    'Our Abeokuta studio is taking a brief break. New orders will dispatch once we reopen.',
  contactEmail: 'hello@bamsthetics.ng',
  whatsappNumber: '+234 800 000 0000',
  instagramHandle: '@bamsthetics.ng',
  complaintReplyEstimate: 'within 1 business day (Mon–Sat, 9 AM – 6 PM WAT)',
  ownerTwoStepEnabled: false,
  deliveryZones: [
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
  ],
};

function formatOptionLabelServer(options: Record<string, string>): string {
  return Object.values(options).filter(Boolean).join(' · ') || 'Standard';
}

function computeTotalProductStock(p: ProductRecord): number {
  if (p.optionVariants && p.optionVariants.length > 0) {
    return p.optionVariants.reduce((sum, v) => sum + Math.max(0, Number(v.stock || 0)), 0);
  }
  if (p.variantStock && Object.keys(p.variantStock).length > 0) {
    return Object.values(p.variantStock).reduce((sum, n) => sum + Math.max(0, Number(n || 0)), 0);
  }
  if (typeof p.stock === 'number') {
    return Math.max(0, p.stock);
  }
  return p.inStock === false ? 0 : 12;
}

function ensureProductDefaults(p: ProductRecord): ProductRecord {
  const variants =
    p.optionVariants && p.optionVariants.length > 0
      ? p.optionVariants.map((v) => formatOptionLabelServer(v.options))
      : p.variants && p.variants.length > 0
        ? p.variants
        : ['Standard'];

  const variantStock: Record<string, number> = { ...(p.variantStock || {}) };
  if (p.optionVariants && p.optionVariants.length > 0) {
    for (const ov of p.optionVariants) {
      variantStock[formatOptionLabelServer(ov.options)] = Math.max(0, Number(ov.stock || 0));
    }
  } else {
    for (const v of variants) {
      if (typeof variantStock[v] !== 'number') {
        variantStock[v] =
          typeof p.stock === 'number'
            ? Math.max(0, p.stock)
            : p.inStock === false || p.soldOut
              ? 0
              : 12;
      }
    }
  }

  const totalStock =
    typeof p.stock === 'number' && !p.optionVariants?.length && !Object.keys(p.variantStock || {}).length
      ? Math.max(0, p.stock)
      : Object.values(variantStock).reduce((sum, n) => sum + Math.max(0, Number(n || 0)), 0);

  const soldOut = Boolean(p.soldOut || p.inStock === false || totalStock <= 0);
  const images =
    p.images && p.images.length > 0
      ? p.images
      : [p.image, ...(p.secondaryImage ? [p.secondaryImage] : [])].filter(Boolean);

  return {
    ...p,
    categories:
      p.categories && p.categories.length > 0 ? p.categories : [p.categorySlug],
    images,
    variants,
    variantStock,
    stock: totalStock,
    soldOut,
    inStock: !soldOut && totalStock > 0,
    visible: p.visible !== false,
  };
}

function loadDb(): DatabaseSchema {
  try {
    if (fs.existsSync(DB_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')) as Partial<DatabaseSchema>;
      let products =
        Array.isArray(parsed.products) && parsed.products.length > 0
          ? parsed.products
          : INITIAL_PRODUCTS;
      if (products.length <= 10) {
        const existingIds = new Set(products.map((p) => p.id));
        const additions = INITIAL_PRODUCTS.filter((p) => !existingIds.has(p.id));
        if (additions.length > 0) {
          products = [...products, ...additions];
        }
      }
      products = products.map(ensureProductDefaults);
      const existingCodes =
        Array.isArray(parsed.discountCodes) && parsed.discountCodes.length > 0
          ? parsed.discountCodes.map((d) => ({
              ...d,
              usedByEmails: Array.isArray(d.usedByEmails) ? d.usedByEmails : [],
            }))
          : INITIAL_DISCOUNT_CODES;
      if (!existingCodes.some((d) => d.code === 'WELCOME10')) {
        existingCodes.push(INITIAL_DISCOUNT_CODES[0]);
      }

      return {
        users: Array.isArray(parsed.users) ? parsed.users : [],
        resetTokens: Array.isArray(parsed.resetTokens) ? parsed.resetTokens : [],
        categories:
          Array.isArray(parsed.categories) && parsed.categories.length > 0
            ? parsed.categories.map((c) => ({ ...c, showWhenEmpty: Boolean(c.showWhenEmpty) }))
            : INITIAL_CATEGORIES,
        categoryRedirects:
          parsed.categoryRedirects && typeof parsed.categoryRedirects === 'object'
            ? parsed.categoryRedirects
            : {},
        products,
        orders: Array.isArray(parsed.orders) ? parsed.orders : [],
        transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
        complaints: Array.isArray(parsed.complaints) ? parsed.complaints : [],
        adminUsers: Array.isArray(parsed.adminUsers) ? parsed.adminUsers : [],
        discountCodes: existingCodes,
        reviews:
          Array.isArray(parsed.reviews) && parsed.reviews.length > 0
            ? parsed.reviews
            : INITIAL_REVIEWS,
        newsletter: Array.isArray(parsed.newsletter) ? parsed.newsletter : [],
        stockHolds: Array.isArray(parsed.stockHolds) ? parsed.stockHolds : [],
        settings: parsed.settings
          ? {
              ...INITIAL_SETTINGS,
              ...parsed.settings,
              deliveryZones:
                Array.isArray(parsed.settings.deliveryZones) &&
                parsed.settings.deliveryZones.length > 0
                  ? parsed.settings.deliveryZones
                  : INITIAL_SETTINGS.deliveryZones,
            }
          : INITIAL_SETTINGS,
        activityLog: Array.isArray(parsed.activityLog) ? parsed.activityLog : [],
        adminCredential: parsed.adminCredential,
      };
    }
  } catch {
    // Fall back to clean initial seed
  }
  const initial: DatabaseSchema = {
    users: [],
    resetTokens: [],
    categories: INITIAL_CATEGORIES,
    categoryRedirects: {},
    products: INITIAL_PRODUCTS.map(ensureProductDefaults),
    orders: [],
    transactions: [],
    complaints: [],
    adminUsers: [],
    discountCodes: INITIAL_DISCOUNT_CODES,
    reviews: INITIAL_REVIEWS,
    newsletter: [],
    stockHolds: [],
    settings: INITIAL_SETTINGS,
    activityLog: [],
  };
  saveDb(initial);
  return initial;
}

function saveDb(data: DatabaseSchema): void {
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

let db: DatabaseSchema = loadDb();

/* -------------------------------------------------------------------------- */
/* Crypto, Session Cookie & Pricing Helpers                                   */
/* -------------------------------------------------------------------------- */

function hashPasswordScrypt(password: string, salt?: string): Promise<{ hash: string; salt: string }> {
  const finalSalt = salt || crypto.randomBytes(16).toString('hex');
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, finalSalt, 64, (err, derivedKey) => {
      if (err) return reject(err);
      resolve({ hash: derivedKey.toString('hex'), salt: finalSalt });
    });
  });
}

async function verifyPasswordScrypt(password: string, hash: string, salt: string): Promise<boolean> {
  const { hash: candidate } = await hashPasswordScrypt(password, salt);
  const bufA = Buffer.from(candidate, 'hex');
  const bufB = Buffer.from(hash, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

interface SignedTokenPayload {
  sub: string;
  sv: number;
  role: 'customer' | 'admin';
  adminRole?: 'owner' | 'staff';
  adminName?: string;
  adminEmail?: string;
  exp: number;
}

function signSessionToken(payload: SignedTokenPayload): string {
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(body)
    .digest('base64url');
  return `${body}.${sig}`;
}

function verifySessionToken(token: string | undefined): SignedTokenPayload | null {
  if (!token || !token.includes('.')) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(body)
    .digest('base64url');
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SignedTokenPayload;
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  const result: Record<string, string> = {};
  if (!header) return result;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) result[key] = decodeURIComponent(val);
  }
  return result;
}

function setSessionCookie(res: Response, name: string, value: string, maxAgeSec = 60 * 60 * 24 * 7): void {
  const serialized = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAgeSec}; HttpOnly; Secure; SameSite=None; Partitioned`;
  res.append('Set-Cookie', serialized);
}

function clearSessionCookie(res: Response, name: string): void {
  const serialized = `${name}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`;
  res.append('Set-Cookie', serialized);
}

function sanitizeUser(u: UserRecord) {
  return {
    id: u.id,
    fullName: u.fullName,
    email: u.email,
    pendingEmail: u.pendingEmail,
    phone: u.phone,
    homeAddress: u.homeAddress,
    addresses: u.addresses,
    wishlist: u.wishlist,
    notifications: u.notifications,
    createdAt: u.createdAt,
  };
}

function isValidNigerianPhone(phone: string): boolean {
  const cleaned = phone.replace(/[\s()-]/g, '');
  return /^0[789]\d{9}$/.test(cleaned) || /^\+234[789]\d{9}$/.test(cleaned);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function calculateDeliveryFeeServer(
  deliveryType: 'pickup' | 'delivery',
  city: string,
  state: string
): { zoneName: string; feeNaira: number } {
  const zones = db.settings?.deliveryZones || INITIAL_SETTINGS.deliveryZones;
  if (deliveryType === 'pickup') {
    const z = zones.find((d) => !d.requiresAddress || d.id === 'abeokuta-pickup');
    return { zoneName: z?.name || 'Abeokuta Studio Pickup', feeNaira: z?.feeNaira ?? 0 };
  }
  const c = city.trim().toLowerCase();
  const s = state.trim().toLowerCase();
  if (c.includes('abeokuta')) {
    const z = zones.find((d) => d.id === 'abeokuta-doorstep') || zones[1];
    return { zoneName: z?.name || 'Within Abeokuta', feeNaira: z?.feeNaira ?? 1500 };
  }
  if (s === 'ogun') {
    const z = zones.find((d) => d.id === 'ogun-express') || zones[2];
    return { zoneName: z?.name || 'Ogun State Express', feeNaira: z?.feeNaira ?? 2500 };
  }
  if (s === 'lagos' || s === 'oyo') {
    const z = zones.find((d) => d.id === 'lagos-ibadan') || zones[3];
    return { zoneName: z?.name || 'Lagos & Ibadan Dispatch', feeNaira: z?.feeNaira ?? 3500 };
  }
  const z = zones.find((d) => d.id === 'nationwide-waybill') || zones[zones.length - 1];
  return {
    zoneName: z?.name || 'Other states (Nationwide)',
    feeNaira: z?.feeNaira ?? 4500,
  };
}

const PAYSTACK_FEE_CONFIG = {
  rate: 0.015,
  flatFeeNaira: 100,
  waiverThresholdNaira: 2500,
  capNaira: 2000,
};

function calculatePaystackFeeServer(baseAmountNaira: number): number {
  if (baseAmountNaira <= 0) return 0;
  const { rate, flatFeeNaira, waiverThresholdNaira, capNaira } = PAYSTACK_FEE_CONFIG;
  const noFlatAmount = baseAmountNaira / (1 - rate);
  const rawAmount =
    noFlatAmount < waiverThresholdNaira
      ? noFlatAmount
      : (baseAmountNaira + flatFeeNaira) / (1 - rate);
  const grossTotal = Math.min(Math.ceil(rawAmount), baseAmountNaira + capNaira);
  return Math.max(0, grossTotal - baseAmountNaira);
}

function productMatchesCategory(p: ProductRecord, slug: string): boolean {
  return p.categorySlug === slug || Boolean(p.categories?.includes(slug));
}

function purgeExpiredStockHolds(): void {
  const now = Date.now();
  const before = db.stockHolds.length;
  db.stockHolds = db.stockHolds.filter((h) => h.expiresAt > now);
  if (db.stockHolds.length !== before) {
    saveDb(db);
  }
}

function getRawProductStockServer(product: ProductRecord, variantNameOrId?: string): number {
  if (product.soldOut || product.inStock === false) return 0;
  if (product.optionVariants && product.optionVariants.length > 0) {
    if (variantNameOrId) {
      const matched = product.optionVariants.find(
        (v) => v.id === variantNameOrId || formatOptionLabelServer(v.options) === variantNameOrId
      );
      if (matched) return Math.max(0, Number(matched.stock || 0));
    }
    return product.optionVariants.reduce((s, v) => s + Math.max(0, Number(v.stock || 0)), 0);
  }
  if (product.variantStock && Object.keys(product.variantStock).length > 0) {
    if (variantNameOrId && typeof product.variantStock[variantNameOrId] === 'number') {
      return Math.max(0, Number(product.variantStock[variantNameOrId]));
    }
    return Object.values(product.variantStock).reduce((s, n) => s + Math.max(0, Number(n || 0)), 0);
  }
  return typeof product.stock === 'number' ? Math.max(0, product.stock) : 12;
}

function getHeldQuantityServer(productId: string, variantNameOrId?: string, excludeRef?: string): number {
  purgeExpiredStockHolds();
  let held = 0;
  for (const hold of db.stockHolds) {
    if (excludeRef && hold.reference === excludeRef) continue;
    for (const item of hold.items) {
      if (item.productId !== productId) continue;
      if (!variantNameOrId) {
        held += item.quantity;
      } else if (item.variantId === variantNameOrId || item.variant === variantNameOrId) {
        held += item.quantity;
      }
    }
  }
  return held;
}

function getAvailableStockServer(product: ProductRecord, variantNameOrId?: string, excludeRef?: string): number {
  const raw = getRawProductStockServer(product, variantNameOrId);
  const held = getHeldQuantityServer(product.id, variantNameOrId, excludeRef);
  return Math.max(0, raw - held);
}

function resolveUnitPriceServer(product: ProductRecord, variantNameOrId?: string): number {
  if (variantNameOrId && product.optionVariants && product.optionVariants.length > 0) {
    const matched = product.optionVariants.find(
      (v) => v.id === variantNameOrId || formatOptionLabelServer(v.options) === variantNameOrId
    );
    if (matched && typeof matched.priceNaira === 'number' && matched.priceNaira > 0) {
      return matched.priceNaira;
    }
  }
  return product.priceNaira;
}

function deductProductStockServer(product: ProductRecord, variantNameOrId: string, qty: number): void {
  if (product.optionVariants && product.optionVariants.length > 0) {
    const matched = product.optionVariants.find(
      (v) => v.id === variantNameOrId || formatOptionLabelServer(v.options) === variantNameOrId
    );
    if (matched) {
      matched.stock = Math.max(0, Number(matched.stock || 0) - qty);
    }
  }
  if (product.variantStock && typeof product.variantStock[variantNameOrId] === 'number') {
    product.variantStock[variantNameOrId] = Math.max(0, product.variantStock[variantNameOrId] - qty);
  }
  const remaining = computeTotalProductStock(product);
  product.stock = remaining;
  product.inStock = remaining > 0;
  product.soldOut = remaining <= 0;
  if (remaining <= 0) {
    product.statusNote = 'Sold Out';
  }
}

function formatReviewerShortName(fullName: string): string {
  const cleaned = String(fullName || '').trim().replace(/\s+/g, ' ');
  if (!cleaned) return 'Verified Buyer';
  const parts = cleaned.split(' ');
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1].charAt(0).toUpperCase()}.`;
}

function decorateProductForPublic(product: ProductRecord) {
  const normalized = ensureProductDefaults(product);
  const approvedReviews = db.reviews.filter(
    (r) => r.productId === normalized.id && r.status === 'Approved'
  );
  const ratingCount = approvedReviews.length;
  const ratingAverage =
    ratingCount > 0
      ? Number(
          (
            approvedReviews.reduce((sum, r) => sum + Number(r.rating || 5), 0) / ratingCount
          ).toFixed(1)
        )
      : 0;
  const availableStock = getAvailableStockServer(normalized);
  const soldOut = Boolean(normalized.soldOut || !normalized.inStock || availableStock <= 0);
  const optionVariants = normalized.optionVariants?.map((ov) => ({
    ...ov,
    stock: Math.max(0, Number(ov.stock || 0) - getHeldQuantityServer(normalized.id, ov.id)),
  }));
  const variantStock: Record<string, number> = {};
  if (normalized.variantStock) {
    for (const [k, val] of Object.entries(normalized.variantStock)) {
      variantStock[k] = Math.max(0, Number(val || 0) - getHeldQuantityServer(normalized.id, k));
    }
  }

  return {
    ...normalized,
    optionVariants,
    variantStock,
    stock: availableStock,
    soldOut,
    inStock: !soldOut,
    ratingAverage,
    ratingCount,
  };
}

function resolvePromoDiscountServer(
  rawCode: unknown,
  subtotalNaira: number,
  deliveryFeeNaira = 0,
  customerEmail = ''
): {
  code?: string;
  discountNaira: number;
  freeDelivery: boolean;
  deliveryDiscountNaira: number;
  label?: string;
  error?: string;
} {
  const code = String(rawCode || '').trim().toUpperCase();
  if (!code) {
    return { discountNaira: 0, freeDelivery: false, deliveryDiscountNaira: 0 };
  }
  const promo = db.discountCodes.find((d) => d.code === code);
  if (!promo || !promo.active) {
    return {
      discountNaira: 0,
      freeDelivery: false,
      deliveryDiscountNaira: 0,
      error: 'Invalid or paused discount code.',
    };
  }
  const now = Date.now();
  if (promo.startsAt && new Date(promo.startsAt).getTime() > now) {
    return {
      discountNaira: 0,
      freeDelivery: false,
      deliveryDiscountNaira: 0,
      error: 'This discount code is not active yet.',
    };
  }
  if (promo.endsAt && new Date(promo.endsAt).getTime() < now) {
    return {
      discountNaira: 0,
      freeDelivery: false,
      deliveryDiscountNaira: 0,
      error: 'This code has expired.',
    };
  }
  if (promo.maxUses && promo.maxUses > 0 && promo.usesCount >= promo.maxUses) {
    return {
      discountNaira: 0,
      freeDelivery: false,
      deliveryDiscountNaira: 0,
      error: 'This discount code has reached its usage limit.',
    };
  }
  const normEmail = customerEmail.trim().toLowerCase();
  if (
    promo.oneUsePerCustomer &&
    normEmail &&
    Array.isArray(promo.usedByEmails) &&
    promo.usedByEmails.includes(normEmail)
  ) {
    return {
      discountNaira: 0,
      freeDelivery: false,
      deliveryDiscountNaira: 0,
      error: 'You have already used this discount code.',
    };
  }
  if (subtotalNaira < promo.minSubtotalNaira) {
    return {
      discountNaira: 0,
      freeDelivery: false,
      deliveryDiscountNaira: 0,
      error: `Spend ₦${promo.minSubtotalNaira.toLocaleString('en-NG')} or more to use this code.`,
    };
  }
  const freeDelivery = Boolean(promo.freeDelivery || promo.type === 'free_delivery');
  const rawDiscount =
    promo.type === 'percent'
      ? Math.round((subtotalNaira * promo.value) / 100)
      : promo.type === 'fixed'
        ? promo.value
        : 0;
  return {
    code,
    discountNaira: Math.min(subtotalNaira, Math.max(0, rawDiscount)),
    freeDelivery,
    deliveryDiscountNaira: freeDelivery ? Math.max(0, deliveryFeeNaira) : 0,
    label: promo.label,
  };
}

function formatNairaServer(amount: number): string {
  return `₦${Math.round(amount).toLocaleString('en-NG')}`;
}

function createOrderGuestViewToken(orderNumber: string, email: string): string {
  const payload = `${orderNumber.toUpperCase()}|${email.toLowerCase()}`;
  return crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
}

function verifyOrderGuestViewToken(
  order: OrderRecord,
  token: string
): boolean {
  if (!token) return false;
  const expected = createOrderGuestViewToken(order.orderNumber, order.email);
  const a = Buffer.from(token, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function sanitizeOrderForCustomer(order: OrderRecord): Omit<OrderRecord, 'privateNotes' | 'statusHistory'> {
  const { privateNotes: _p, statusHistory: _h, ...safe } = order;
  return safe;
}

function buildOrderReceiptLines(order: OrderRecord): string[] {
  const fee = order.processing_fee ?? order.paystackFeeNaira;
  const lines = [`Subtotal: ${formatNairaServer(order.subtotalNaira)}`];
  if (order.discountNaira && order.discountNaira > 0) {
    lines.push(
      `Discount${order.discountCode ? ` (${order.discountCode})` : ''}: -${formatNairaServer(order.discountNaira)}`
    );
  }
  lines.push(
    `Delivery (${order.deliveryZoneName}): ${order.deliveryFeeNaira === 0 ? 'Free' : formatNairaServer(order.deliveryFeeNaira)}`,
    `Payment processing fee: ${formatNairaServer(fee)}`,
    `Total: ${formatNairaServer(order.totalNaira)}`
  );
  if (order.refundedNaira && order.refundedNaira > 0) {
    lines.push(`Refunded: ${formatNairaServer(order.refundedNaira)}`);
  }
  return lines;
}

function buildStatusEmailPreview(
  order: OrderRecord,
  status: string,
  customMessage?: string,
  extra?: { courier?: string; trackingNote?: string; reason?: string; refundAmountNaira?: number }
) {
  const subject = `Bamsthetics.ng · Order #${order.orderNumber} is now ${status}`;
  const greeting = `Hi ${order.customerName},`;
  const guestToken = createOrderGuestViewToken(order.orderNumber, order.email);
  const viewLink = `#/orders/${order.orderNumber}?token=${encodeURIComponent(guestToken)}`;

  const lines = [
    greeting,
    '',
    `Your Bamsthetics.ng order #${order.orderNumber} (Paystack Ref: ${order.reference}) has been updated to: ${status}.`,
  ];
  if (status === 'Processing') {
    lines.push("We're preparing your order in our Abeokuta studio.");
  } else if (status === 'Shipped') {
    const courier = extra?.courier || order.shippingDetails?.courier || '';
    const tracking = extra?.trackingNote || order.shippingDetails?.trackingNote || '';
    lines.push(
      `Your order has been handed to ${courier || 'our courier'}.`,
      tracking ? `Tracking / rider note: ${tracking}` : ''
    );
  } else if (status === 'Ready for pickup') {
    lines.push(
      'Ready for pickup at Ibara / Oke-Ilewo Studio, Abeokuta (Mon–Sat, 9:00 AM – 6:00 PM WAT).'
    );
  } else if (status === 'Delivered') {
    const firstItem = order.items[0];
    const reviewLink = firstItem
      ? `#/product/${firstItem.productId}?order=${encodeURIComponent(order.orderNumber)}`
      : '#/shop';
    lines.push(
      'We hope you love your pretty pieces!',
      `Leave a verified review for your order: ${reviewLink}`
    );
  } else if (status === 'Cancelled') {
    if (extra?.reason) lines.push(`Reason: ${extra.reason}`);
    lines.push('If you already paid, our team will process your refund via Paystack.');
  } else if (status === 'Refunded' || (extra?.refundAmountNaira && extra.refundAmountNaira > 0)) {
    const amt = extra?.refundAmountNaira ?? order.refundedNaira ?? order.totalNaira;
    lines.push(
      `Refund issued: ${formatNairaServer(amt)} returned to your Paystack payment method (typically reflects within 3–7 business days).`
    );
  }
  if (customMessage && customMessage.trim()) {
    lines.push('', `Note from our Abeokuta studio: ${customMessage.trim()}`);
  }
  lines.push(
    '',
    ...buildOrderReceiptLines(order),
    '',
    `Delivery option: ${order.deliveryZoneName}`,
    `Destination: ${order.address}`,
    `View order: ${viewLink}`,
    '',
    'Pretty things for pretty lives,',
    'Bamsthetics.ng · Abeokuta, Ogun State'
  );
  return {
    subject,
    recipientEmail: order.email,
    body: lines.filter((l, idx, arr) => !(l === '' && arr[idx - 1] === '')).join('\n'),
  };
}

/* -------------------------------------------------------------------------- */
/* Auth & CSRF Middleware                                                     */
/* -------------------------------------------------------------------------- */

function getOptionalUser(req: Request): UserRecord | null {
  const cookies = parseCookies(req);
  const payload = verifySessionToken(cookies[USER_COOKIE]);
  if (!payload || payload.role !== 'customer') return null;
  const found = db.users.find((u) => u.id === payload.sub);
  if (!found || found.sessionVersion !== payload.sv) return null;
  return found;
}

function verifyCsrf(req: Request, res: Response, next: NextFunction): void {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    next();
    return;
  }
  const xrw = req.get('x-requested-with');
  const origin = req.get('origin');
  const host = req.get('x-forwarded-host') || req.get('host');
  if (xrw === 'XMLHttpRequest') {
    next();
    return;
  }
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) {
        next();
        return;
      }
    } catch {
      // Invalid origin URL
    }
  }
  res.status(403).json({ error: 'Cross-site request rejected' });
}

function requireCustomer(req: Request, res: Response, next: NextFunction): void {
  const user = getOptionalUser(req);
  if (!user) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  (req as Request & { currentUser: UserRecord }).currentUser = user;
  next();
}

interface AdminActor {
  id: string;
  name: string;
  email: string;
  role: 'owner' | 'staff';
}

const adminLoginAttempts = new Map<string, { count: number; resetAt: number }>();
const pendingAdminTwoStep = new Map<
  string,
  { code: string; actor: AdminActor; expiresAt: number }
>();

function getAdminActor(req: Request): AdminActor | null {
  const cookies = parseCookies(req);
  const payload = verifySessionToken(cookies[ADMIN_COOKIE]);
  if (!payload || payload.role !== 'admin') return null;

  if (payload.sub.startsWith('staff:')) {
    const id = payload.sub.slice('staff:'.length);
    const staff = db.adminUsers.find((u) => u.id === id && u.active);
    if (!staff) return null;
    return { id: staff.id, name: staff.name, email: staff.email, role: staff.role };
  }

  return {
    id: payload.sub,
    name: payload.adminName || 'Studio Owner',
    email: payload.adminEmail || 'owner@bamsthetics.ng',
    role: payload.adminRole === 'staff' ? 'staff' : 'owner',
  };
}

function isAdminAuthenticated(req: Request): boolean {
  return Boolean(getAdminActor(req));
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  const actor = getAdminActor(req);
  if (!actor) {
    res.status(401).json({ error: 'Admin authentication required' });
    return;
  }
  (req as Request & { adminActor: AdminActor }).adminActor = actor;
  next();
}

function requireOwner(req: Request, res: Response, next: NextFunction): void {
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  const actor = getAdminActor(req);
  if (!actor) {
    res.status(401).json({ error: 'Admin authentication required' });
    return;
  }
  if (actor.role !== 'owner') {
    res.status(403).json({ error: 'Only the shop owner can perform this action.' });
    return;
  }
  (req as Request & { adminActor: AdminActor }).adminActor = actor;
  next();
}

function logAdminActivity(
  actor: AdminActor,
  action: string,
  target: string,
  details: string
): void {
  db.activityLog.unshift({
    id: `act-${crypto.randomUUID().slice(0, 8)}`,
    actorName: actor.name,
    actorEmail: actor.email,
    actorRole: actor.role,
    action,
    target,
    details,
    createdAt: new Date().toISOString(),
  });
  if (db.activityLog.length > 500) {
    db.activityLog = db.activityLog.slice(0, 500);
  }
}

/* -------------------------------------------------------------------------- */
/* Express App & API Router                                                   */
/* -------------------------------------------------------------------------- */

async function createServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Paystack server-to-server webhook (raw body HMAC-SHA512 verified; skips browser CSRF)
  app.post(
    '/api/webhooks/paystack',
    express.raw({ type: 'application/json', limit: '2mb' }),
    (req, res) => {
      const paystackSecret = process.env.PAYSTACK_SECRET_KEY?.trim();
      if (!paystackSecret) {
        res.status(503).json({ error: 'Paystack webhook secret not configured.' });
        return;
      }
      const signature = req.get('x-paystack-signature') || '';
      const rawBody = Buffer.isBuffer(req.body)
        ? req.body
        : Buffer.from(JSON.stringify(req.body || ''));
      const expectedHex = crypto
        .createHmac('sha512', paystackSecret)
        .update(rawBody)
        .digest('hex');

      const sigBuf = Buffer.from(signature, 'utf8');
      const expBuf = Buffer.from(expectedHex, 'utf8');
      if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
        res.status(401).json({ error: 'Invalid Paystack signature.' });
        return;
      }

      let eventPayload: {
        event?: string;
        data?: { reference?: string; amount?: number; channel?: string; status?: string };
      } = {};
      try {
        eventPayload = JSON.parse(rawBody.toString('utf8'));
      } catch {
        res.status(400).json({ error: 'Invalid webhook payload.' });
        return;
      }

      if (eventPayload.event === 'charge.success' && eventPayload.data?.reference) {
        const ref = String(eventPayload.data.reference).trim();
        const order = db.orders.find((o) => o.reference === ref);
        if (order) {
          const baseOrderNaira =
            Math.max(0, order.subtotalNaira - (order.discountNaira || 0)) +
            order.deliveryFeeNaira;
          const authoritativeFee = calculatePaystackFeeServer(baseOrderNaira);
          const expectedTotalNaira = baseOrderNaira + authoritativeFee;
          const expectedKobo = Math.round(expectedTotalNaira * 100);
          const paidKobo = Number(eventPayload.data.amount || 0);

          if (paidKobo !== expectedKobo) {
            res.status(400).json({
              error: 'Paid amount does not match order amount plus processing fee.',
            });
            return;
          }

          const wasAlreadyPaid = order.paystackVerified;
          order.paystackFeeNaira = authoritativeFee;
          order.processing_fee = authoritativeFee;
          order.totalNaira = expectedTotalNaira;
          order.paystackVerified = true;
          order.status = 'Paid';
          if (!wasAlreadyPaid) {
            db.stockHolds = db.stockHolds.filter((h) => h.reference !== ref);
            for (const item of order.items) {
              const p = db.products.find((prod) => prod.id === item.productId);
              if (p) deductProductStockServer(p, item.variant, item.quantity);
            }
          }
          const nowIso = new Date().toISOString();
          order.timeline.unshift({
            label: 'Paid',
            completed: true,
            date: nowIso,
            note: 'Confirmed via Paystack webhook',
          });
          order.emailLog.push({
            status: 'Paid',
            sentAt: nowIso,
            subject: `Bamsthetics.ng · Order #${order.orderNumber} payment confirmed`,
            message: buildOrderReceiptLines(order).join('\n'),
          });

          const existingTx = db.transactions.find((t) => t.reference === ref);
          if (existingTx) {
            existingTx.status = 'Successful';
            existingTx.amountNaira = expectedTotalNaira;
            existingTx.processing_fee = authoritativeFee;
          }
          saveDb(db);
        }
      }

      res.json({ received: true });
    }
  );

  const api = express.Router();
  api.use(express.json({ limit: '8mb' }));
  api.use(verifyCsrf);

  // Health
  api.get('/health', (_req, res) => {
    res.json({ ok: true, paystackConfigured: Boolean(process.env.PAYSTACK_SECRET_KEY) });
  });

  /* --------------------------- Auth Routes --------------------------- */

  api.post('/auth/register', async (req, res) => {
    const fullName = String(req.body?.fullName || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const phone = String(req.body?.phone || '').trim();
    const password = String(req.body?.password || '');

    if (!fullName) {
      res.status(400).json({ error: 'Enter your full name' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Enter a valid email address' });
      return;
    }
    if (!isValidNigerianPhone(phone)) {
      res.status(400).json({ error: 'Enter a valid Nigerian phone number' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters' });
      return;
    }
    if (db.users.some((u) => u.email.toLowerCase() === email)) {
      res.status(409).json({ error: 'An account with this email address already exists.' });
      return;
    }

    const { hash, salt } = await hashPasswordScrypt(password);
    const id = `cust-${crypto.randomUUID().slice(0, 8)}`;

    const prefill = req.body?.prefillAddress;
    const addresses: SavedAddress[] = [];
    let homeAddress: HomeAddress | undefined;
    if (prefill && prefill.street && prefill.city && prefill.state) {
      homeAddress = {
        street: String(prefill.street).trim(),
        landmark: String(prefill.landmark || '').trim(),
        city: String(prefill.city).trim(),
        state: String(prefill.state).trim(),
      };
      addresses.push({
        id: `addr-${crypto.randomUUID().slice(0, 8)}`,
        label: 'Home',
        recipientName: fullName,
        recipientPhone: phone,
        ...homeAddress,
        isDefault: true,
      });
    }

    const newUser: UserRecord = {
      id,
      fullName,
      email,
      phone,
      passwordHash: hash,
      passwordSalt: salt,
      homeAddress,
      addresses,
      wishlist: [],
      notifications: { orderUpdates: true, offersAndArrivals: false },
      sessionVersion: 1,
      createdAt: new Date().toISOString(),
    };

    db.users.push(newUser);
    db.orders = db.orders.map((o) =>
      o.email.toLowerCase() === email && !o.userId ? { ...o, userId: id } : o
    );
    db.transactions = db.transactions.map((t) =>
      t.email.toLowerCase() === email && !t.userId ? { ...t, userId: id } : t
    );
    saveDb(db);

    const token = signSessionToken({
      sub: newUser.id,
      sv: newUser.sessionVersion,
      role: 'customer',
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
    });
    setSessionCookie(res, USER_COOKIE, token);
    res.status(201).json({ user: sanitizeUser(newUser) });
  });

  api.post('/auth/login', async (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    const user = db.users.find((u) => u.email.toLowerCase() === email);
    if (!user) {
      res.status(401).json({ error: 'Email or password is incorrect' });
      return;
    }

    const ok = await verifyPasswordScrypt(password, user.passwordHash, user.passwordSalt);
    if (!ok) {
      res.status(401).json({ error: 'Email or password is incorrect' });
      return;
    }

    const token = signSessionToken({
      sub: user.id,
      sv: user.sessionVersion,
      role: 'customer',
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
    });
    setSessionCookie(res, USER_COOKIE, token);
    res.json({ user: sanitizeUser(user) });
  });

  api.post('/auth/logout', (_req, res) => {
    clearSessionCookie(res, USER_COOKIE);
    res.json({ ok: true });
  });

  api.post('/auth/forgot-password', (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const user = db.users.find((u) => u.email.toLowerCase() === email);
    if (user) {
      const rawToken = crypto.randomBytes(24).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
      db.resetTokens = db.resetTokens.filter((t) => t.userId !== user.id && !t.used);
      db.resetTokens.push({
        tokenHash,
        userId: user.id,
        expiresAt: Date.now() + 1000 * 60 * 30,
        used: false,
      });
      saveDb(db);
    }
    // Identical response regardless of whether email exists
    res.json({
      ok: true,
      message: 'If an account exists for that email address, we have sent a password reset link.',
    });
  });

  api.post('/auth/reset-password', async (req, res) => {
    const rawToken = String(req.body?.token || '').trim();
    const newPassword = String(req.body?.newPassword || '');

    if (!rawToken || newPassword.length < 8) {
      res.status(400).json({ error: 'Valid reset token and password (at least 8 characters) are required.' });
      return;
    }

    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const record = db.resetTokens.find(
      (t) => t.tokenHash === tokenHash && !t.used && t.expiresAt > Date.now()
    );
    if (!record) {
      res.status(400).json({ error: 'Reset link is invalid or has expired.' });
      return;
    }

    const user = db.users.find((u) => u.id === record.userId);
    if (!user) {
      res.status(400).json({ error: 'Reset link is invalid or has expired.' });
      return;
    }

    const { hash, salt } = await hashPasswordScrypt(newPassword);
    user.passwordHash = hash;
    user.passwordSalt = salt;
    user.sessionVersion += 1;
    record.used = true;
    saveDb(db);

    res.json({ ok: true, message: 'Password updated. You can now log in.' });
  });

  api.post('/auth/logout-all', requireCustomer, (req, res) => {
    const user = (req as Request & { currentUser: UserRecord }).currentUser;
    user.sessionVersion += 1;
    saveDb(db);
    clearSessionCookie(res, USER_COOKIE);
    res.json({ ok: true });
  });

  /* --------------------------- Profile /me Routes --------------------------- */

  api.get('/me', (req, res) => {
    const user = getOptionalUser(req);
    if (!user) {
      res.json({ user: null });
      return;
    }
    res.json({ user: sanitizeUser(user) });
  });

  api.put('/me', requireCustomer, (req, res) => {
    const user = (req as Request & { currentUser: UserRecord }).currentUser;
    const fullName = String(req.body?.fullName || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const phone = String(req.body?.phone || '').trim();

    if (!fullName) {
      res.status(400).json({ error: 'Full name is required' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Enter a valid email address' });
      return;
    }
    if (!isValidNigerianPhone(phone)) {
      res.status(400).json({ error: 'Enter a valid Nigerian phone number' });
      return;
    }

    const emailChanged = email !== user.email.toLowerCase();
    if (
      emailChanged &&
      db.users.some((u) => u.id !== user.id && u.email.toLowerCase() === email)
    ) {
      res.status(409).json({ error: 'Another account is already using that email address.' });
      return;
    }

    user.fullName = fullName;
    user.phone = phone;
    if (emailChanged) {
      user.pendingEmail = email;
    }

    const home = req.body?.homeAddress;
    if (home && home.street && home.city) {
      user.homeAddress = {
        street: String(home.street).trim(),
        landmark: String(home.landmark || '').trim(),
        city: String(home.city).trim(),
        state: String(home.state || 'Ogun').trim(),
      };
    } else if (req.body?.homeAddress === null || req.body?.homeAddress === undefined) {
      user.homeAddress = undefined;
    }

    saveDb(db);
    res.json({ user: sanitizeUser(user), emailPending: emailChanged });
  });

  api.post('/me/confirm-email', requireCustomer, (req, res) => {
    const user = (req as Request & { currentUser: UserRecord }).currentUser;
    if (user.pendingEmail) {
      user.email = user.pendingEmail;
      user.pendingEmail = undefined;
      saveDb(db);
    }
    res.json({ user: sanitizeUser(user) });
  });

  api.delete('/me', requireCustomer, async (req, res) => {
    const user = (req as Request & { currentUser: UserRecord }).currentUser;
    const password = String(req.body?.password || '');

    const ok = await verifyPasswordScrypt(password, user.passwordHash, user.passwordSalt);
    if (!ok) {
      res.status(400).json({ error: 'Password is incorrect' });
      return;
    }

    const deletedId = user.id;
    const deletedEmail = user.email.toLowerCase();
    db.orders = db.orders.map((o) =>
      o.userId === deletedId || o.email.toLowerCase() === deletedEmail
        ? {
            ...o,
            userId: undefined,
            customerName: 'Deleted Customer',
            email: 'redacted@archived.local',
            phone: 'Redacted',
            recipientName: 'Redacted',
            recipientPhone: 'Redacted',
            address: 'Redacted for privacy',
          }
        : o
    );
    db.transactions = db.transactions.map((t) =>
      t.userId === deletedId || t.email.toLowerCase() === deletedEmail
        ? { ...t, userId: undefined, email: 'redacted@archived.local' }
        : t
    );
    db.users = db.users.filter((u) => u.id !== deletedId);
    saveDb(db);
    clearSessionCookie(res, USER_COOKIE);
    res.json({ ok: true });
  });

  /* --------------------------- Addresses Routes --------------------------- */

  api.get('/me/addresses', requireCustomer, (req, res) => {
    const user = (req as Request & { currentUser: UserRecord }).currentUser;
    res.json({ addresses: user.addresses });
  });

  api.post('/me/addresses', requireCustomer, (req, res) => {
    const user = (req as Request & { currentUser: UserRecord }).currentUser;
    if (user.addresses.length >= 10) {
      res.status(400).json({ error: 'You can save up to 10 delivery addresses.' });
      return;
    }

    const label = String(req.body?.label || '').trim();
    const recipientName = String(req.body?.recipientName || '').trim();
    const recipientPhone = String(req.body?.recipientPhone || '').trim();
    const street = String(req.body?.street || '').trim();
    const landmark = String(req.body?.landmark || '').trim();
    const city = String(req.body?.city || '').trim();
    const state = String(req.body?.state || '').trim();
    const isDefault = Boolean(req.body?.isDefault) || user.addresses.length === 0;

    if (!label || !recipientName || !street || !city || !state) {
      res.status(400).json({ error: 'All required address fields must be filled.' });
      return;
    }
    if (!isValidNigerianPhone(recipientPhone)) {
      res.status(400).json({ error: 'Enter a valid Nigerian phone number for the courier.' });
      return;
    }

    if (isDefault) {
      user.addresses = user.addresses.map((a) => ({ ...a, isDefault: false }));
    }

    const created: SavedAddress = {
      id: `addr-${crypto.randomUUID().slice(0, 8)}`,
      label,
      recipientName,
      recipientPhone,
      street,
      landmark,
      city,
      state,
      isDefault,
    };
    user.addresses.push(created);
    saveDb(db);
    res.status(201).json({ address: created, addresses: user.addresses });
  });

  api.put('/me/addresses/:id', requireCustomer, (req, res) => {
    const user = (req as Request & { currentUser: UserRecord }).currentUser;
    const addrId = String(req.params.id);
    const target = user.addresses.find((a) => a.id === addrId);
    if (!target) {
      res.status(404).json({ error: 'Address not found' });
      return;
    }

    const label = String(req.body?.label || '').trim();
    const recipientName = String(req.body?.recipientName || '').trim();
    const recipientPhone = String(req.body?.recipientPhone || '').trim();
    const street = String(req.body?.street || '').trim();
    const landmark = String(req.body?.landmark || '').trim();
    const city = String(req.body?.city || '').trim();
    const state = String(req.body?.state || '').trim();
    const isDefault = Boolean(req.body?.isDefault);

    if (!label || !recipientName || !street || !city || !state) {
      res.status(400).json({ error: 'All required address fields must be filled.' });
      return;
    }
    if (!isValidNigerianPhone(recipientPhone)) {
      res.status(400).json({ error: 'Enter a valid Nigerian phone number for the courier.' });
      return;
    }

    if (isDefault) {
      user.addresses = user.addresses.map((a) => ({ ...a, isDefault: false }));
    }
    target.label = label;
    target.recipientName = recipientName;
    target.recipientPhone = recipientPhone;
    target.street = street;
    target.landmark = landmark;
    target.city = city;
    target.state = state;
    if (isDefault || user.addresses.length === 1) {
      target.isDefault = true;
    }

    saveDb(db);
    res.json({ address: target, addresses: user.addresses });
  });

  api.delete('/me/addresses/:id', requireCustomer, (req, res) => {
    const user = (req as Request & { currentUser: UserRecord }).currentUser;
    const addrId = String(req.params.id);
    const target = user.addresses.find((a) => a.id === addrId);
    if (!target) {
      res.status(404).json({ error: 'Address not found' });
      return;
    }
    if (target.isDefault) {
      res.status(400).json({
        error: 'The default address cannot be deleted until another default address is chosen.',
      });
      return;
    }
    user.addresses = user.addresses.filter((a) => a.id !== addrId);
    saveDb(db);
    res.json({ addresses: user.addresses });
  });

  api.post('/me/addresses/:id/default', requireCustomer, (req, res) => {
    const user = (req as Request & { currentUser: UserRecord }).currentUser;
    const addrId = String(req.params.id);
    if (!user.addresses.some((a) => a.id === addrId)) {
      res.status(404).json({ error: 'Address not found' });
      return;
    }
    user.addresses = user.addresses.map((a) => ({
      ...a,
      isDefault: a.id === addrId,
    }));
    saveDb(db);
    res.json({ addresses: user.addresses });
  });

  /* --------------------------- Settings & Password --------------------------- */

  api.get('/me/settings', requireCustomer, (req, res) => {
    const user = (req as Request & { currentUser: UserRecord }).currentUser;
    res.json({ notifications: user.notifications });
  });

  api.put('/me/settings', requireCustomer, (req, res) => {
    const user = (req as Request & { currentUser: UserRecord }).currentUser;
    user.notifications = {
      orderUpdates: Boolean(req.body?.orderUpdates),
      offersAndArrivals: Boolean(req.body?.offersAndArrivals),
    };
    saveDb(db);
    res.json({ notifications: user.notifications });
  });

  api.post('/me/change-password', requireCustomer, async (req, res) => {
    const user = (req as Request & { currentUser: UserRecord }).currentUser;
    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');

    const ok = await verifyPasswordScrypt(currentPassword, user.passwordHash, user.passwordSalt);
    if (!ok) {
      res.status(400).json({ error: 'Current password is incorrect' });
      return;
    }
    if (newPassword.length < 8) {
      res.status(400).json({ error: 'New password must be at least 8 characters' });
      return;
    }

    const { hash, salt } = await hashPasswordScrypt(newPassword);
    user.passwordHash = hash;
    user.passwordSalt = salt;
    user.sessionVersion += 1;
    saveDb(db);

    const token = signSessionToken({
      sub: user.id,
      sv: user.sessionVersion,
      role: 'customer',
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
    });
    setSessionCookie(res, USER_COOKIE, token);
    res.json({ ok: true });
  });

  /* --------------------------- Wishlist Routes --------------------------- */

  api.get('/me/wishlist', requireCustomer, (req, res) => {
    const user = (req as Request & { currentUser: UserRecord }).currentUser;
    res.json({ wishlist: user.wishlist });
  });

  api.post('/me/wishlist/merge', requireCustomer, (req, res) => {
    const user = (req as Request & { currentUser: UserRecord }).currentUser;
    const incoming = Array.isArray(req.body?.productIds)
      ? req.body.productIds.map(String)
      : [];
    user.wishlist = Array.from(new Set([...user.wishlist, ...incoming]));
    saveDb(db);
    res.json({ wishlist: user.wishlist });
  });

  api.post('/me/wishlist/:product_id', requireCustomer, (req, res) => {
    const user = (req as Request & { currentUser: UserRecord }).currentUser;
    const productId = String(req.params.product_id);
    if (!user.wishlist.includes(productId)) {
      user.wishlist.push(productId);
      saveDb(db);
    }
    res.json({ wishlist: user.wishlist });
  });

  api.delete('/me/wishlist/:product_id', requireCustomer, (req, res) => {
    const user = (req as Request & { currentUser: UserRecord }).currentUser;
    const productId = String(req.params.product_id);
    user.wishlist = user.wishlist.filter((id) => id !== productId);
    saveDb(db);
    res.json({ wishlist: user.wishlist });
  });

  /* --------------------------- Checkout, Orders & Transactions --------------------------- */

  api.post('/checkout/promo', (req, res) => {
    const user = getOptionalUser(req);
    const rawCode = req.body?.code;
    const subtotalNaira = Math.max(0, Number(req.body?.subtotalNaira || 0));
    const deliveryFeeNaira = Math.max(0, Number(req.body?.deliveryFeeNaira || 0));
    const email = String(req.body?.email || user?.email || '').trim().toLowerCase();
    const result = resolvePromoDiscountServer(rawCode, subtotalNaira, deliveryFeeNaira, email);
    if (result.error) {
      res.status(400).json({ error: result.error });
      return;
    }
    if (!result.code) {
      res.status(400).json({ error: 'Enter a discount code.' });
      return;
    }
    res.json({
      valid: true,
      code: result.code,
      discountNaira: result.discountNaira,
      freeDelivery: result.freeDelivery,
      deliveryDiscountNaira: result.deliveryDiscountNaira,
      label: result.label,
    });
  });

  api.post('/checkout/validate', (req, res) => {
    const user = getOptionalUser(req);
    const reference = String(req.body?.reference || `HOLD-${crypto.randomUUID().slice(0, 8)}`).trim();
    const email = String(req.body?.email || user?.email || '').trim().toLowerCase();
    const deliveryType = req.body?.deliveryType === 'pickup' ? 'pickup' : 'delivery';
    const addressFields = req.body?.addressFields || {};
    const rawDiscountCode = req.body?.discountCode;
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];

    if (rawItems.length === 0) {
      res.status(400).json({ error: 'Your cart is empty.' });
      return;
    }

    const resolvedHoldItems: StockHoldRecord['items'] = [];
    const unavailableItems: Array<{ productId: string; name: string; available: number }> = [];
    let subtotalNaira = 0;

    for (const raw of rawItems) {
      const product = db.products.find((p) => p.id === String(raw?.productId));
      const qty = Math.max(1, Math.min(20, Number(raw?.quantity || 1)));
      const variantIdOrLabel = String(raw?.variantId || raw?.variant || '');
      const variantLabel = String(raw?.variant || product?.variants?.[0] || 'Standard');

      if (!product || product.visible === false) {
        unavailableItems.push({
          productId: String(raw?.productId || ''),
          name: 'Unavailable item',
          available: 0,
        });
        continue;
      }

      const available = getAvailableStockServer(product, variantIdOrLabel || variantLabel, reference);
      if (available < qty) {
        unavailableItems.push({
          productId: product.id,
          name: `${product.name}${variantLabel ? ` (${variantLabel})` : ''}`,
          available,
        });
        continue;
      }

      const unitPrice = resolveUnitPriceServer(product, variantIdOrLabel || variantLabel);
      subtotalNaira += unitPrice * qty;
      resolvedHoldItems.push({
        productId: product.id,
        variant: variantLabel,
        variantId: raw?.variantId ? String(raw.variantId) : undefined,
        quantity: qty,
      });
    }

    if (unavailableItems.length > 0) {
      const first = unavailableItems[0];
      res.status(409).json({
        error:
          first.available <= 0
            ? `${first.name} is sold out or no longer available.`
            : `Only ${first.available} of ${first.name} left in stock.`,
        unavailableItems,
      });
      return;
    }

    const city = String(addressFields?.city || '');
    const state = String(addressFields?.state || '');
    const { zoneName, feeNaira: baseDeliveryFeeNaira } = calculateDeliveryFeeServer(
      deliveryType,
      city,
      state
    );

    const promoResolved = resolvePromoDiscountServer(
      rawDiscountCode,
      subtotalNaira,
      baseDeliveryFeeNaira,
      email
    );
    if (promoResolved.error) {
      res.status(400).json({ error: promoResolved.error });
      return;
    }

    const effectiveDeliveryFeeNaira = Math.max(
      0,
      baseDeliveryFeeNaira - promoResolved.deliveryDiscountNaira
    );
    const discountedSubtotal = Math.max(0, subtotalNaira - promoResolved.discountNaira);
    const baseOrderNaira = discountedSubtotal + effectiveDeliveryFeeNaira;
    const paystackFeeNaira = calculatePaystackFeeServer(baseOrderNaira);
    const totalNaira = baseOrderNaira + paystackFeeNaira;

    // Reserve stock for 15 minutes
    purgeExpiredStockHolds();
    db.stockHolds = db.stockHolds.filter((h) => h.reference !== reference);
    db.stockHolds.push({
      reference,
      items: resolvedHoldItems,
      expiresAt: Date.now() + 15 * 60 * 1000,
    });
    saveDb(db);

    res.json({
      valid: true,
      reference,
      zoneName,
      subtotalNaira,
      discountCode: promoResolved.code,
      discountLabel: promoResolved.label,
      discountNaira: promoResolved.discountNaira,
      freeDelivery: promoResolved.freeDelivery,
      deliveryDiscountNaira: promoResolved.deliveryDiscountNaira,
      deliveryFeeNaira: effectiveDeliveryFeeNaira,
      paystackFeeNaira,
      totalNaira,
      holdExpiresAt: Date.now() + 15 * 60 * 1000,
    });
  });

  api.post('/checkout/verify', async (req, res) => {
    const user = getOptionalUser(req);
    const reference = String(req.body?.reference || '').trim();
    const customerName = String(req.body?.customerName || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const phone = String(req.body?.phone || '').trim();
    const recipientName = String(req.body?.recipientName || customerName).trim();
    const recipientPhone = String(req.body?.recipientPhone || phone).trim();
    const deliveryType = req.body?.deliveryType === 'pickup' ? 'pickup' : 'delivery';
    const addressFields = req.body?.addressFields || {};
    const note = String(req.body?.note || '').trim();
    const rawDiscountCode = req.body?.discountCode;
    const payChannelRaw = String(req.body?.payChannel || 'Card');
    const payChannel: TransactionRecord['method'] =
      payChannelRaw === 'Bank Transfer'
        ? 'Bank Transfer'
        : payChannelRaw === 'USSD'
          ? 'USSD'
          : 'Card';

    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
    if (!reference || rawItems.length === 0 || !customerName || !isValidEmail(email) || !isValidNigerianPhone(phone)) {
      res.status(400).json({ error: 'Invalid checkout details or empty cart.' });
      return;
    }

    // Recompute authoritative subtotal and enforce available stock
    const resolvedItems: OrderRecord['items'] = [];
    const stockDeductions: Array<{ product: ProductRecord; variantKey: string; qty: number }> = [];
    for (const raw of rawItems) {
      const product = db.products.find((p) => p.id === String(raw?.productId));
      const qty = Math.max(1, Math.min(20, Number(raw?.quantity || 1)));
      const variantLabel = String(raw?.variant || product?.variants?.[0] || 'Standard');
      const variantIdOrLabel = String(raw?.variantId || variantLabel);

      if (!product || product.visible === false) {
        res.status(409).json({ error: `One of your selected items is no longer available.` });
        return;
      }

      const available = getAvailableStockServer(product, variantIdOrLabel, reference);
      if (available < qty) {
        res.status(409).json({
          error:
            available <= 0
              ? `${product.name} (${variantLabel}) just sold out.`
              : `Only ${available} of ${product.name} (${variantLabel}) left in stock.`,
        });
        return;
      }

      const unitPrice = resolveUnitPriceServer(product, variantIdOrLabel);
      resolvedItems.push({
        productId: product.id,
        name: product.name,
        variant: variantLabel,
        quantity: qty,
        unitPriceNaira: unitPrice,
        lineTotalNaira: unitPrice * qty,
        image: product.image,
      });
      stockDeductions.push({ product, variantKey: variantIdOrLabel, qty });
    }

    const subtotalNaira = resolvedItems.reduce((s, i) => s + i.lineTotalNaira, 0);
    const city = String(addressFields?.city || '');
    const state = String(addressFields?.state || '');
    const { zoneName, feeNaira: baseDeliveryFeeNaira } = calculateDeliveryFeeServer(
      deliveryType,
      city,
      state
    );

    const promoResolved = resolvePromoDiscountServer(
      rawDiscountCode,
      subtotalNaira,
      baseDeliveryFeeNaira,
      email
    );
    if (promoResolved.error) {
      res.status(400).json({ error: promoResolved.error });
      return;
    }
    const discountNaira = promoResolved.discountNaira;
    const deliveryFeeNaira = Math.max(0, baseDeliveryFeeNaira - promoResolved.deliveryDiscountNaira);
    const discountedSubtotal = Math.max(0, subtotalNaira - discountNaira);

    // Discount is deducted before computing Paystack processing fee (Option A)
    const baseOrderNaira = discountedSubtotal + deliveryFeeNaira;
    const paystackFeeNaira = calculatePaystackFeeServer(baseOrderNaira);
    const totalNaira = baseOrderNaira + paystackFeeNaira;
    const expectedKobo = Math.round(totalNaira * 100);

    const addressText =
      deliveryType === 'pickup'
        ? 'Studio Pickup (Ibara / Oke-Ilewo, Abeokuta)'
        : `${String(addressFields?.street || '').trim()}${
            addressFields?.landmark ? `, ${String(addressFields.landmark).trim()}` : ''
          }, ${city.trim()}, ${state.trim()}`;

    if (deliveryType === 'delivery' && (!String(addressFields?.street || '').trim() || !city.trim() || !state.trim())) {
      res.status(400).json({ error: 'Delivery street, city, and state are required.' });
      return;
    }

    // Server-side Paystack verification when PAYSTACK_SECRET_KEY is configured
    const paystackSecret = process.env.PAYSTACK_SECRET_KEY?.trim();
    let verifiedWithPaystack = false;
    let orderStatus = 'Paid';
    let txStatus: TransactionRecord['status'] = 'Successful';

    if (paystackSecret) {
      try {
        const verifyResp = await fetch(
          `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
          {
            headers: {
              Authorization: `Bearer ${paystackSecret}`,
            },
          }
        );
        const verifyJson = (await verifyResp.json()) as {
          status?: boolean;
          data?: { status?: string; amount?: number; channel?: string };
        };
        if (
          verifyResp.ok &&
          verifyJson.status &&
          verifyJson.data?.status === 'success' &&
          Number(verifyJson.data.amount || 0) >= expectedKobo
        ) {
          verifiedWithPaystack = true;
          orderStatus = 'Paid';
          txStatus = 'Successful';
        } else {
          db.stockHolds = db.stockHolds.filter((h) => h.reference !== reference);
          const failedTx: TransactionRecord = {
            id: `tx-${crypto.randomUUID().slice(0, 8)}`,
            reference,
            orderNumber: '',
            userId: user?.id,
            email,
            createdAt: new Date().toISOString(),
            method: payChannel,
            amountNaira: totalNaira,
            processing_fee: paystackFeeNaira,
            discountNaira,
            status: 'Failed',
          };
          db.transactions.unshift(failedTx);
          saveDb(db);
          res.status(402).json({
            error: 'Paystack could not verify payment. Try again or use another payment method.',
          });
          return;
        }
      } catch {
        res.status(502).json({ error: 'Could not reach Paystack verification server.' });
        return;
      }
    } else {
      // Preview mode without PAYSTACK_SECRET_KEY: never fake server verification
      orderStatus = 'Pending payment';
      txStatus = 'Successful';
    }

    // Deduct stock, release hold, and increment discount code usage
    db.stockHolds = db.stockHolds.filter((h) => h.reference !== reference);
    for (const d of stockDeductions) {
      deductProductStockServer(d.product, d.variantKey, d.qty);
    }
    if (promoResolved.code) {
      const promo = db.discountCodes.find((d) => d.code === promoResolved.code);
      if (promo) {
        promo.usesCount += 1;
        if (!promo.usedByEmails) promo.usedByEmails = [];
        if (email && !promo.usedByEmails.includes(email)) {
          promo.usedByEmails.push(email);
        }
      }
    }

    const orderNumber = `BMS-${Math.floor(1000 + Math.random() * 9000)}`;
    const nowIso = new Date().toISOString();

    const newOrder: OrderRecord = {
      orderNumber,
      reference,
      userId: user?.id,
      createdAt: nowIso,
      status: orderStatus,
      customerName,
      email,
      phone,
      recipientName,
      recipientPhone,
      deliveryZoneName: zoneName,
      address: addressText,
      note,
      items: resolvedItems,
      subtotalNaira,
      discountCode: promoResolved.code,
      discountNaira: discountNaira + promoResolved.deliveryDiscountNaira,
      deliveryFeeNaira,
      paystackFeeNaira,
      processing_fee: paystackFeeNaira,
      totalNaira,
      channel: verifiedWithPaystack ? `Paystack (${payChannel})` : `Paystack Preview (${payChannel})`,
      paystackVerified: verifiedWithPaystack,
      timeline: [
        {
          label: verifiedWithPaystack ? 'Paid' : 'Pending payment',
          completed: true,
          date: nowIso,
          note: verifiedWithPaystack
            ? 'Verified by Paystack'
            : 'Preview order recorded (add PAYSTACK_SECRET_KEY for live Paystack verification)',
        },
        { label: 'Processing', completed: false },
        { label: 'Shipped', completed: false },
        { label: 'Delivered', completed: false },
      ],
      emailLog: [],
    };
    newOrder.emailLog.push({
      status: orderStatus,
      sentAt: nowIso,
      subject: `Bamsthetics.ng · Order #${orderNumber} (${orderStatus})`,
      message: buildOrderReceiptLines(newOrder).join('\n'),
    });

    const newTx: TransactionRecord = {
      id: `tx-${crypto.randomUUID().slice(0, 8)}`,
      reference,
      orderNumber,
      userId: user?.id,
      email,
      createdAt: nowIso,
      method: payChannel,
      amountNaira: totalNaira,
      processing_fee: paystackFeeNaira,
      discountNaira: discountNaira + promoResolved.deliveryDiscountNaira,
      status: txStatus,
    };

    db.orders.unshift(newOrder);
    db.transactions.unshift(newTx);
    saveDb(db);

    res.status(201).json({ order: newOrder, transaction: newTx });
  });

  api.post('/transactions/abandoned', (req, res) => {
    const user = getOptionalUser(req);
    const reference = String(req.body?.reference || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const amountNaira = Number(req.body?.amountNaira || 0);
    if (!reference) {
      res.status(400).json({ error: 'Reference required' });
      return;
    }
    const tx: TransactionRecord = {
      id: `tx-${crypto.randomUUID().slice(0, 8)}`,
      reference,
      orderNumber: '',
      userId: user?.id,
      email,
      createdAt: new Date().toISOString(),
      method: 'Card',
      amountNaira,
      status: 'Abandoned',
    };
    db.transactions.unshift(tx);
    saveDb(db);
    res.status(201).json({ transaction: tx });
  });

  api.get('/me/orders', requireCustomer, (req, res) => {
    const user = (req as Request & { currentUser: UserRecord }).currentUser;
    const statusFilter = String(req.query.status || 'all').toLowerCase();
    const mine = db.orders.filter(
      (o) =>
        o.userId === user.id ||
        o.email.toLowerCase() === user.email.toLowerCase()
    );
    const filtered = mine
      .filter((o) => {
        if (statusFilter === 'all' || !statusFilter) return true;
        if (statusFilter === 'delivered') return o.status === 'Delivered';
        if (statusFilter === 'cancelled') {
          return o.status === 'Cancelled' || o.status === 'Refunded';
        }
        if (statusFilter === 'in_progress') {
          return !['Delivered', 'Cancelled', 'Refunded'].includes(o.status);
        }
        return o.status.toLowerCase() === statusFilter;
      })
      .map(sanitizeOrderForCustomer);
    res.json({ orders: filtered });
  });

  api.get('/me/orders/:id', requireCustomer, (req, res) => {
    const user = (req as Request & { currentUser: UserRecord }).currentUser;
    const id = String(req.params.id).toLowerCase();
    const order = db.orders.find(
      (o) =>
        (o.orderNumber.toLowerCase() === id || o.reference.toLowerCase() === id) &&
        (o.userId === user.id || o.email.toLowerCase() === user.email.toLowerCase())
    );
    if (!order) {
      res.status(404).json({ error: 'Order not found' });
      return;
    }
    res.json({ order: sanitizeOrderForCustomer(order) });
  });

  api.get('/orders/track/:id', (req, res) => {
    const id = String(req.params.id).toLowerCase();
    const email = String(req.query.email || '').trim().toLowerCase();
    const token = String(req.query.token || '').trim();
    const user = getOptionalUser(req);
    const order = db.orders.find(
      (o) => o.orderNumber.toLowerCase() === id || o.reference.toLowerCase() === id
    );
    if (!order) {
      res.status(404).json({ error: 'Order not found' });
      return;
    }
    const isOwner =
      user &&
      (order.userId === user.id ||
        order.email.toLowerCase() === user.email.toLowerCase());
    const hasValidEmail = Boolean(email && order.email.toLowerCase() === email);
    const hasValidToken = verifyOrderGuestViewToken(order, token);
    if (!isOwner && !hasValidEmail && !hasValidToken) {
      res.status(401).json({ error: 'Enter the email used for this order or log in to view it.' });
      return;
    }
    res.json({ order: sanitizeOrderForCustomer(order) });
  });

  api.get('/me/transactions', requireCustomer, (req, res) => {
    const user = (req as Request & { currentUser: UserRecord }).currentUser;
    const statusFilter = String(req.query.status || 'all').toLowerCase();
    const days = Number(req.query.days || 0);
    const now = Date.now();

    const list = db.transactions.filter((t) => {
      const owns =
        t.userId === user.id ||
        t.email.toLowerCase() === user.email.toLowerCase();
      if (!owns) return false;
      if (statusFilter !== 'all' && statusFilter && t.status.toLowerCase() !== statusFilter) {
        return false;
      }
      if (days > 0) {
        const diff = now - new Date(t.createdAt).getTime();
        if (diff > days * 24 * 60 * 60 * 1000) return false;
      }
      return true;
    });
    res.json({ transactions: list });
  });

  /* --------------------------- Uploads & Complaints --------------------------- */

  api.post('/uploads', (req, res) => {
    const mimeType = String(req.body?.mimeType || '');
    const dataBase64 = String(req.body?.dataBase64 || '');

    if (!['image/jpeg', 'image/png'].includes(mimeType)) {
      res.status(400).json({ error: 'Only JPG or PNG images are allowed.' });
      return;
    }

    const stripped = dataBase64.replace(/^data:image\/(jpeg|png);base64,/, '');
    const buffer = Buffer.from(stripped, 'base64');

    if (buffer.byteLength === 0 || buffer.byteLength > 5 * 1024 * 1024) {
      res.status(400).json({ error: 'Each image must be 5 MB or smaller.' });
      return;
    }

    const isJpeg =
      mimeType === 'image/jpeg' &&
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff;
    const isPng =
      mimeType === 'image/png' &&
      buffer.length >= 4 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47;

    if (!isJpeg && !isPng) {
      res.status(400).json({ error: 'File contents do not match a valid JPG or PNG image.' });
      return;
    }

    const ext = isJpeg ? 'jpg' : 'png';
    const fileName = `${crypto.randomUUID()}.${ext}`;
    const resolved = path.resolve(UPLOADS_DIR, fileName);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload path' });
      return;
    }

    fs.writeFileSync(resolved, buffer);
    res.status(201).json({ url: `/api/uploads/${fileName}` });
  });

  api.get('/uploads/:filename', (req, res) => {
    const filename = String(req.params.filename || '');
    if (!/^[a-f0-9-]+\.(jpg|png)$/i.test(filename)) {
      res.status(404).end();
      return;
    }
    const resolved = path.resolve(UPLOADS_DIR, filename);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).end();
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.type(filename.endsWith('.png') ? 'image/png' : 'image/jpeg');
    res.sendFile(resolved);
  });

  api.post('/complaints', (req, res) => {
    const user = getOptionalUser(req);
    const problemType = String(req.body?.problemType || '').trim();
    const orderNumber = String(req.body?.orderNumber || '').trim();
    const description = String(req.body?.description || '').trim();
    const email = String(req.body?.email || user?.email || '').trim().toLowerCase();
    const phone = String(req.body?.phone || user?.phone || '').trim();
    const photos = Array.isArray(req.body?.photos)
      ? req.body.photos
          .map(String)
          .filter((u: string) => u.startsWith('/api/uploads/'))
          .slice(0, 3)
      : [];

    if (!problemType || !orderNumber) {
      res.status(400).json({ error: 'Select the problem type and order reference.' });
      return;
    }
    if (description.length < 20) {
      res.status(400).json({ error: 'Please describe what happened in at least 20 characters.' });
      return;
    }
    if (!isValidEmail(email) || !isValidNigerianPhone(phone)) {
      res.status(400).json({ error: 'Valid contact email and Nigerian phone number are required.' });
      return;
    }

    const reference = `BMS-C-${String(db.complaints.length + 1).padStart(4, '0')}`;
    const created: ComplaintRecord = {
      reference,
      userId: user?.id,
      email,
      phone,
      problemType,
      orderNumber,
      status: 'Received',
      createdAt: new Date().toISOString(),
      messages: [
        {
          id: `msg-${Date.now()}`,
          sender: 'customer',
          senderName: user?.fullName || email,
          text: description,
          photos,
          createdAt: new Date().toISOString(),
        },
      ],
    };

    db.complaints.unshift(created);
    saveDb(db);
    res.status(201).json({ complaint: created });
  });

  api.get('/me/complaints', requireCustomer, (req, res) => {
    const user = (req as Request & { currentUser: UserRecord }).currentUser;
    const list = db.complaints.filter(
      (c) =>
        c.userId === user.id ||
        c.email.toLowerCase() === user.email.toLowerCase()
    );
    res.json({ complaints: list });
  });

  api.get('/me/complaints/:id', requireCustomer, (req, res) => {
    const user = (req as Request & { currentUser: UserRecord }).currentUser;
    const ref = String(req.params.id).toLowerCase();
    const found = db.complaints.find(
      (c) =>
        c.reference.toLowerCase() === ref &&
        (c.userId === user.id || c.email.toLowerCase() === user.email.toLowerCase())
    );
    if (!found) {
      res.status(404).json({ error: 'Complaint not found' });
      return;
    }
    res.json({ complaint: found });
  });

  api.post('/me/complaints/:id/reply', requireCustomer, (req, res) => {
    const user = (req as Request & { currentUser: UserRecord }).currentUser;
    const ref = String(req.params.id).toLowerCase();
    const found = db.complaints.find(
      (c) =>
        c.reference.toLowerCase() === ref &&
        (c.userId === user.id || c.email.toLowerCase() === user.email.toLowerCase())
    );
    if (!found) {
      res.status(404).json({ error: 'Complaint not found' });
      return;
    }
    if (found.status === 'Closed') {
      res.status(400).json({ error: 'This complaint is closed.' });
      return;
    }

    const text = String(req.body?.text || '').trim();
    const photos = Array.isArray(req.body?.photos)
      ? req.body.photos
          .map(String)
          .filter((u: string) => u.startsWith('/api/uploads/'))
          .slice(0, 3)
      : [];

    if (!text && photos.length === 0) {
      res.status(400).json({ error: 'Enter a message or attach a photo.' });
      return;
    }

    found.status = 'In review';
    found.messages.push({
      id: `msg-${Date.now()}`,
      sender: 'customer',
      senderName: user.fullName,
      text,
      photos,
      createdAt: new Date().toISOString(),
    });
    saveDb(db);
    res.json({ complaint: found });
  });

  /* --------------------------- Catalog & Discovery Routes --------------------------- */

  api.get('/categories', (_req, res) => {
    const visible = db.categories
      .filter((c) => c.visible)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((c) => {
        const visibleProducts = db.products.filter(
          (p) => p.visible !== false && productMatchesCategory(p, c.slug)
        );
        return {
          ...c,
          productCount: visibleProducts.length,
        };
      })
      .filter((c) => c.productCount > 0 || Boolean(c.showWhenEmpty));
    res.json({ categories: visible });
  });

  api.get('/categories/:slug', (req, res) => {
    const slug = String(req.params.slug).trim().toLowerCase();
    const redirectedSlug = db.categoryRedirects[slug];
    if (redirectedSlug) {
      const targetCat = db.categories.find((c) => c.slug === redirectedSlug && c.visible);
      if (targetCat) {
        res.json({
          redirectToSlug: targetCat.slug,
          category: {
            ...targetCat,
            productCount: db.products.filter(
              (p) => p.visible !== false && productMatchesCategory(p, targetCat.slug)
            ).length,
          },
        });
        return;
      }
    }
    const cat = db.categories.find((c) => c.slug === slug && c.visible);
    if (!cat) {
      res.status(404).json({ error: 'Category not found' });
      return;
    }
    res.json({
      category: {
        ...cat,
        productCount: db.products.filter(
          (p) => p.visible !== false && productMatchesCategory(p, cat.slug)
        ).length,
      },
    });
  });

  function computeBestsellerSalesMap(): Map<string, number> {
    const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const salesCounts = new Map<string, number>();
    for (const order of db.orders) {
      if (order.status === 'Cancelled' || order.status === 'Refunded') continue;
      if (new Date(order.createdAt).getTime() < cutoff) continue;
      for (const item of order.items) {
        salesCounts.set(
          item.productId,
          (salesCounts.get(item.productId) || 0) + item.quantity
        );
      }
    }
    return salesCounts;
  }

  function sortProductsList(items: ProductRecord[], sort: string): ProductRecord[] {
    if (sort === 'price_asc') {
      return [...items].sort((a, b) => a.priceNaira - b.priceNaira);
    }
    if (sort === 'price_desc') {
      return [...items].sort((a, b) => b.priceNaira - a.priceNaira);
    }
    if (sort === 'newest') {
      return [...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }
    if (sort === 'bestsellers') {
      const salesCounts = computeBestsellerSalesMap();
      return [...items].sort((a, b) => {
        const diff = (salesCounts.get(b.id) || 0) - (salesCounts.get(a.id) || 0);
        if (diff !== 0) return diff;
        return Number(Boolean(b.featured)) - Number(Boolean(a.featured));
      });
    }
    return [...items].sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)));
  }

  api.get('/categories/:slug/products', (req, res) => {
    const slug = String(req.params.slug).trim().toLowerCase();
    const redirectedSlug = db.categoryRedirects[slug];
    const resolvedSlug = redirectedSlug || slug;
    const cat = db.categories.find((c) => c.slug === resolvedSlug && c.visible);
    if (!cat) {
      res.status(404).json({ error: 'Category not found' });
      return;
    }

    const sort = String(req.query.sort || 'newest');
    const minPrice = Number(req.query.minPrice || 0);
    const maxPrice = Number(req.query.maxPrice || 0);
    const inStockOnly = req.query.inStock === 'true';
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.max(1, Math.min(50, Number(req.query.limit || 12)));

    let items = db.products.filter(
      (p) => p.visible !== false && productMatchesCategory(p, cat.slug)
    );
    if (inStockOnly) {
      items = items.filter((p) => getAvailableStockServer(p) > 0 && p.inStock !== false && !p.soldOut);
    }
    if (minPrice > 0) items = items.filter((p) => p.priceNaira >= minPrice);
    if (maxPrice > 0) items = items.filter((p) => p.priceNaira <= maxPrice);

    items = sortProductsList(items, sort);
    const total = items.length;
    const paged = items.slice((page - 1) * limit, page * limit).map(decorateProductForPublic);
    res.json({
      redirectToSlug: redirectedSlug ? cat.slug : undefined,
      category: cat,
      products: paged,
      total,
      page,
      limit,
      hasMore: page * limit < total,
    });
  });

  api.get('/products/search', (req, res) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    const categorySlug = String(req.query.category || '').trim().toLowerCase();
    const sort = String(req.query.sort || 'newest');
    const minPrice = Number(req.query.minPrice || 0);
    const maxPrice = Number(req.query.maxPrice || 0);
    const inStockOnly = req.query.inStock === 'true';
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.max(1, Math.min(50, Number(req.query.limit || 12)));

    const visibleCats = db.categories.filter((c) => c.visible);
    const visibleSlugs = new Set(visibleCats.map((c) => c.slug));
    const catNameMap = new Map(visibleCats.map((c) => [c.slug, c.name.toLowerCase()]));

    const matchingCategories = q
      ? visibleCats
          .filter(
            (c) =>
              c.name.toLowerCase().includes(q) ||
              c.slug.toLowerCase().includes(q) ||
              c.description.toLowerCase().includes(q)
          )
          .map((c) => ({
            ...c,
            productCount: db.products.filter(
              (p) => p.visible !== false && productMatchesCategory(p, c.slug)
            ).length,
          }))
          .filter((c) => c.productCount > 0 || Boolean(c.showWhenEmpty))
      : [];

    let items = db.products.filter((p) => {
      if (p.visible === false) return false;
      const cats = p.categories && p.categories.length > 0 ? p.categories : [p.categorySlug];
      if (!cats.some((slug) => visibleSlugs.has(slug))) return false;
      if (categorySlug && !productMatchesCategory(p, categorySlug)) return false;
      if (inStockOnly && (getAvailableStockServer(p) <= 0 || p.soldOut || !p.inStock)) return false;
      if (minPrice > 0 && p.priceNaira < minPrice) return false;
      if (maxPrice > 0 && p.priceNaira > maxPrice) return false;
      if (!q) return true;
      const catNamesText = cats.map((s) => catNameMap.get(s) || s).join(' ');
      return (
        p.name.toLowerCase().includes(q) ||
        p.shortNote.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        catNamesText.includes(q)
      );
    });

    items = sortProductsList(items, sort);
    const total = items.length;
    const paged = items.slice((page - 1) * limit, page * limit).map(decorateProductForPublic);

    res.json({
      categories: matchingCategories,
      products: paged,
      total,
      page,
      limit,
      hasMore: page * limit < total,
    });
  });

  api.get('/products', (_req, res) => {
    const visibleSlugs = new Set(db.categories.filter((c) => c.visible).map((c) => c.slug));
    const list = db.products
      .filter((p) => {
        if (p.visible === false) return false;
        const cats = p.categories && p.categories.length > 0 ? p.categories : [p.categorySlug];
        return cats.some((slug) => visibleSlugs.has(slug));
      })
      .map(decorateProductForPublic);
    res.json({ products: list });
  });

  api.get('/products/new', (req, res) => {
    const count = Math.max(1, Math.min(12, Number(req.query.count || 4)));
    const visibleSlugs = new Set(db.categories.filter((c) => c.visible).map((c) => c.slug));
    const newest = db.products
      .filter((p) => {
        if (p.visible === false || getAvailableStockServer(p) <= 0) return false;
        const cats = p.categories && p.categories.length > 0 ? p.categories : [p.categorySlug];
        return cats.some((slug) => visibleSlugs.has(slug));
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, count)
      .map(decorateProductForPublic);
    res.json({ products: newest });
  });

  api.get('/products/bestsellers', (req, res) => {
    const count = Math.max(1, Math.min(12, Number(req.query.count || 4)));
    const salesCounts = computeBestsellerSalesMap();
    const visibleSlugs = new Set(db.categories.filter((c) => c.visible).map((c) => c.slug));
    const ranked = db.products
      .filter((p) => {
        if (p.visible === false || getAvailableStockServer(p) <= 0) return false;
        const cats = p.categories && p.categories.length > 0 ? p.categories : [p.categorySlug];
        return cats.some((slug) => visibleSlugs.has(slug));
      })
      .sort((a, b) => {
        const featDiff = Number(Boolean(b.featured)) - Number(Boolean(a.featured));
        if (featDiff !== 0) return featDiff;
        return (salesCounts.get(b.id) || 0) - (salesCounts.get(a.id) || 0);
      })
      .slice(0, count)
      .map(decorateProductForPublic);
    res.json({ products: ranked });
  });

  api.get('/products/random', (req, res) => {
    const count = Math.max(1, Math.min(20, Number(req.query.count || 8)));
    const maxPerCat = Math.max(1, Math.min(10, Number(req.query.max_per_category || 3)));
    const excludeSet = new Set(
      String(req.query.exclude || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    );
    const avoidRepeatSet = new Set(
      String(req.query.avoid_repeat || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    );

    const visibleSlugs = new Set(db.categories.filter((c) => c.visible).map((c) => c.slug));
    const basePool = db.products.filter((p) => {
      if (p.visible === false || getAvailableStockServer(p) <= 0 || excludeSet.has(p.id)) {
        return false;
      }
      const cats = p.categories && p.categories.length > 0 ? p.categories : [p.categorySlug];
      return cats.some((slug) => visibleSlugs.has(slug));
    });

    const shuffleArr = (arr: ProductRecord[]) => {
      const copy = [...arr];
      for (let i = copy.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = copy[i];
        copy[i] = copy[j];
        copy[j] = tmp;
      }
      return copy;
    };

    const freshFirst = shuffleArr(basePool.filter((p) => !avoidRepeatSet.has(p.id)));
    const fallbackLater = shuffleArr(basePool.filter((p) => avoidRepeatSet.has(p.id)));
    const orderedPool = [...freshFirst, ...fallbackLater];

    const chosen: ProductRecord[] = [];
    const catCount = new Map<string, number>();
    for (const prod of orderedPool) {
      if (chosen.length >= count) break;
      const seenInCat = catCount.get(prod.categorySlug) || 0;
      if (seenInCat >= maxPerCat) continue;
      chosen.push(prod);
      catCount.set(prod.categorySlug, seenInCat + 1);
    }

    res.json({ products: chosen.map(decorateProductForPublic) });
  });

  api.get('/products/:id', (req, res) => {
    const prod = db.products.find(
      (p) => p.id === String(req.params.id) && p.visible !== false
    );
    if (!prod) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }
    res.json({ product: decorateProductForPublic(prod) });
  });

  /* --------------------------- Public Store Config, Reviews & Newsletter --------------------------- */

  api.get('/store-config', (_req, res) => {
    res.json({
      settings: {
        announcementBanner: db.settings.announcementBanner,
        holidayMode: db.settings.holidayMode,
        holidayMessage: db.settings.holidayMessage,
        contactEmail: db.settings.contactEmail,
        whatsappNumber: db.settings.whatsappNumber,
        instagramHandle: db.settings.instagramHandle,
        complaintReplyEstimate: db.settings.complaintReplyEstimate,
        deliveryZones: db.settings.deliveryZones,
      },
    });
  });

  api.get('/products/:id/reviews', (req, res) => {
    const prodId = String(req.params.id);
    const reviews = db.reviews
      .filter((r) => r.productId === prodId && r.status === 'Approved')
      .map((r) => ({
        ...r,
        authorName: formatReviewerShortName(r.authorName),
      }));
    const ratingCount = reviews.length;
    const ratingAverage =
      ratingCount > 0
        ? Number(
            (reviews.reduce((s, r) => s + Number(r.rating || 5), 0) / ratingCount).toFixed(1)
          )
        : 0;
    res.json({ reviews, ratingAverage, ratingCount });
  });

  api.post('/products/:id/reviews', (req, res) => {
    const prodId = String(req.params.id);
    const product = db.products.find((p) => p.id === prodId);
    if (!product) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }
    const user = getOptionalUser(req);
    const suppliedOrderNum = String(req.body?.orderNumber || '').trim().toLowerCase();
    const suppliedEmail = String(req.body?.email || user?.email || '').trim().toLowerCase();

    // Only customers with a Delivered order containing this product can submit a review
    const deliveredOrder = db.orders.find((o) => {
      if (o.status !== 'Delivered') return false;
      const containsProduct = o.items.some((item) => item.productId === prodId);
      if (!containsProduct) return false;
      if (user) {
        if (o.userId === user.id || o.email.toLowerCase() === user.email.toLowerCase()) {
          return !suppliedOrderNum || o.orderNumber.toLowerCase() === suppliedOrderNum;
        }
      }
      if (suppliedOrderNum && suppliedEmail) {
        return (
          o.orderNumber.toLowerCase() === suppliedOrderNum &&
          o.email.toLowerCase() === suppliedEmail
        );
      }
      return false;
    });

    if (!deliveredOrder) {
      res.status(403).json({
        error: 'Only customers with a delivered order for this item can submit a review. Enter your delivered order number and email, or log in to your account.',
      });
      return;
    }

    const rawAuthor = String(req.body?.authorName || deliveredOrder.customerName || user?.fullName || '').trim();
    const rating = Math.max(1, Math.min(5, Math.round(Number(req.body?.rating || 0))));
    const text = String(req.body?.text || '').trim().slice(0, 500);
    const photos = Array.isArray(req.body?.photos)
      ? req.body.photos
          .map(String)
          .filter((u: string) => u.startsWith('/api/uploads/'))
          .slice(0, 2)
      : [];

    if (!rating || rating < 1 || rating > 5) {
      res.status(400).json({ error: 'Select a star rating from 1 to 5.' });
      return;
    }

    const alreadyReviewed = db.reviews.some(
      (r) => r.productId === prodId && r.orderNumber === deliveredOrder.orderNumber
    );
    if (alreadyReviewed) {
      res.status(409).json({ error: 'You have already submitted a review for this order item.' });
      return;
    }

    const created: ReviewRecord = {
      id: `rev-${crypto.randomUUID().slice(0, 8)}`,
      productId: product.id,
      productName: product.name,
      authorName: formatReviewerShortName(rawAuthor),
      orderNumber: deliveredOrder.orderNumber,
      rating,
      text,
      photos,
      status: 'Pending',
      createdAt: new Date().toISOString(),
    };
    db.reviews.unshift(created);
    saveDb(db);
    res.status(201).json({
      review: created,
      message: 'Thank you! Your review has been submitted and is awaiting studio approval.',
    });
  });

  api.post('/newsletter', (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }
    let existing = db.newsletter.find((n) => n.email === email);
    if (!existing) {
      existing = {
        id: `sub-${crypto.randomUUID().slice(0, 8)}`,
        email,
        unsubscribeToken: crypto.randomBytes(16).toString('hex'),
        unsubscribed: false,
        createdAt: new Date().toISOString(),
      };
      db.newsletter.unshift(existing);
    } else {
      existing.unsubscribed = false;
      if (!existing.unsubscribeToken) {
        existing.unsubscribeToken = crypto.randomBytes(16).toString('hex');
      }
    }
    saveDb(db);
    res.status(201).json({
      subscribed: true,
      message: "You're on the list.",
      welcomeCode: 'WELCOME10',
      unsubscribeUrl: `/api/newsletter/unsubscribe?email=${encodeURIComponent(email)}&token=${encodeURIComponent(existing.unsubscribeToken || '')}`,
    });
  });

  api.get('/newsletter/unsubscribe', (req, res) => {
    const email = String(req.query.email || '').trim().toLowerCase();
    const token = String(req.query.token || '').trim();
    const sub = db.newsletter.find((n) => n.email === email);
    if (!sub || (sub.unsubscribeToken && sub.unsubscribeToken !== token)) {
      res.status(404).send(
        '<html><body style="font-family:sans-serif;background:#FCE7EE;color:#3A1626;padding:40px;text-align:center;"><h1>Unsubscribe link invalid</h1><p>We could not match this newsletter subscription.</p></body></html>'
      );
      return;
    }
    sub.unsubscribed = true;
    saveDb(db);
    if (req.accepts('json') && !req.accepts('html')) {
      res.json({ unsubscribed: true, message: "You've been unsubscribed from Bamsthetics.ng emails." });
      return;
    }
    res.type('html').send(
      `<!doctype html><html><head><title>Unsubscribed | Bamsthetics.ng</title></head><body style="font-family:sans-serif;background:#FCE7EE;color:#3A1626;padding:48px 20px;text-align:center;"><div style="max-width:440px;margin:0 auto;background:#FFF6F9;border:1px solid #F5C3D3;padding:32px;border-radius:16px;"><h1 style="font-family:Georgia,serif;color:#D13069;margin-top:0;">Bamsthetics.ng</h1><p><strong>${email}</strong> has been unsubscribed from new arrivals emails.</p><a href="/" style="display:inline-block;margin-top:16px;padding:10px 20px;background:#D13069;color:#FFF6F9;text-decoration:none;border-radius:999px;">Back to shop</a></div></body></html>`
    );
  });

  /* --------------------------- Admin Auth & Operations --------------------------- */

  api.get('/admin/auth-status', (req, res) => {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    const configured =
      Boolean(envPasscode) || Boolean(db.adminCredential) || db.adminUsers.length > 0;
    const actor = getAdminActor(req);
    res.json({
      authenticated: Boolean(actor),
      actor,
      needsSetup: !configured,
      usingEnvPasscode: Boolean(envPasscode),
    });
  });

  api.post('/admin/setup', async (req, res) => {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    if (envPasscode || db.adminCredential || db.adminUsers.length > 0) {
      res.status(409).json({ error: 'Owner account is already configured.' });
      return;
    }
    const name = String(req.body?.name || 'Studio Owner').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (!name || !isValidEmail(email)) {
      res.status(400).json({ error: 'Enter owner name and a valid email address.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Choose an admin password of at least 8 characters.' });
      return;
    }
    const { hash, salt } = await hashPasswordScrypt(password);
    const ownerUser: AdminUserRecord = {
      id: `adm-${crypto.randomUUID().slice(0, 8)}`,
      name,
      email,
      role: 'owner',
      passwordHash: hash,
      passwordSalt: salt,
      active: true,
      createdAt: new Date().toISOString(),
    };
    db.adminUsers.push(ownerUser);
    db.adminCredential = {
      passwordHash: hash,
      passwordSalt: salt,
      claimedAt: ownerUser.createdAt,
    };
    const actor: AdminActor = {
      id: ownerUser.id,
      name: ownerUser.name,
      email: ownerUser.email,
      role: 'owner',
    };
    logAdminActivity(actor, 'Owner setup', ownerUser.email, 'Claimed initial store owner access');
    saveDb(db);

    const token = signSessionToken({
      sub: `staff:${ownerUser.id}`,
      sv: 1,
      role: 'admin',
      adminRole: 'owner',
      adminName: ownerUser.name,
      adminEmail: ownerUser.email,
      exp: Date.now() + 1000 * 60 * 60 * 12,
    });
    setSessionCookie(res, ADMIN_COOKIE, token, 60 * 60 * 12);
    res.status(201).json({ authenticated: true, actor });
  });

  api.post('/admin/login', async (req, res) => {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    const ipKey = req.ip || 'unknown';
    const now = Date.now();
    const attemptState = adminLoginAttempts.get(ipKey);
    if (attemptState && now < attemptState.resetAt && attemptState.count >= 5) {
      res.status(429).json({
        error: 'Too many failed login attempts. Please wait 15 minutes before trying again.',
      });
      return;
    }

    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();

    let matchedActor: AdminActor | null = null;
    if (email && db.adminUsers.length > 0) {
      const staff = db.adminUsers.find((u) => u.email === email && u.active);
      if (staff) {
        const ok = await verifyPasswordScrypt(password, staff.passwordHash, staff.passwordSalt);
        if (ok) {
          matchedActor = {
            id: staff.id,
            name: staff.name,
            email: staff.email,
            role: staff.role,
          };
        }
      }
    }

    if (!matchedActor && envPasscode) {
      const a = Buffer.from(password, 'utf8');
      const b = Buffer.from(envPasscode, 'utf8');
      if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
        matchedActor = {
          id: 'env-owner',
          name: 'Studio Owner',
          email: email || 'owner@bamsthetics.ng',
          role: 'owner',
        };
      }
    }

    if (!matchedActor && db.adminCredential) {
      const ok = await verifyPasswordScrypt(
        password,
        db.adminCredential.passwordHash,
        db.adminCredential.passwordSalt
      );
      if (ok && (!email || db.adminUsers.length === 0)) {
        matchedActor = {
          id: 'legacy-owner',
          name: 'Studio Owner',
          email: email || 'owner@bamsthetics.ng',
          role: 'owner',
        };
      }
    }

    if (!matchedActor) {
      const prevCount = attemptState && now < attemptState.resetAt ? attemptState.count : 0;
      adminLoginAttempts.set(ipKey, {
        count: prevCount + 1,
        resetAt: now + 15 * 60 * 1000,
      });
      res.status(401).json({ error: 'Email or password is incorrect.' });
      return;
    }

    adminLoginAttempts.delete(ipKey);

    if (matchedActor.role === 'owner' && db.settings.ownerTwoStepEnabled) {
      const challengeToken = crypto.randomUUID();
      const otpCode = String(Math.floor(100000 + Math.random() * 900000));
      pendingAdminTwoStep.set(challengeToken, {
        code: otpCode,
        actor: matchedActor,
        expiresAt: now + 10 * 60 * 1000,
      });
      res.json({
        requiresTwoStep: true,
        challengeToken,
        previewCode: otpCode,
      });
      return;
    }

    const token = signSessionToken({
      sub:
        matchedActor.id === 'env-owner' || matchedActor.id === 'legacy-owner'
          ? matchedActor.id
          : `staff:${matchedActor.id}`,
      sv: 1,
      role: 'admin',
      adminRole: matchedActor.role,
      adminName: matchedActor.name,
      adminEmail: matchedActor.email,
      exp: Date.now() + 1000 * 60 * 60 * 12,
    });
    setSessionCookie(res, ADMIN_COOKIE, token, 60 * 60 * 12);
    logAdminActivity(matchedActor, 'Admin login', matchedActor.email, `Signed in as ${matchedActor.role}`);
    saveDb(db);
    res.json({ authenticated: true, actor: matchedActor });
  });

  api.post('/admin/login/verify-2fa', (req, res) => {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    const challengeToken = String(req.body?.challengeToken || '');
    const code = String(req.body?.code || '').trim();
    const record = pendingAdminTwoStep.get(challengeToken);
    if (!record || Date.now() > record.expiresAt) {
      res.status(400).json({ error: 'Verification code expired. Please sign in again.' });
      return;
    }
    if (record.code !== code) {
      res.status(401).json({ error: 'Incorrect verification code.' });
      return;
    }
    pendingAdminTwoStep.delete(challengeToken);
    const { actor } = record;
    const token = signSessionToken({
      sub:
        actor.id === 'env-owner' || actor.id === 'legacy-owner'
          ? actor.id
          : `staff:${actor.id}`,
      sv: 1,
      role: 'admin',
      adminRole: actor.role,
      adminName: actor.name,
      adminEmail: actor.email,
      exp: Date.now() + 1000 * 60 * 60 * 12,
    });
    setSessionCookie(res, ADMIN_COOKIE, token, 60 * 60 * 12);
    logAdminActivity(actor, 'Admin 2FA login', actor.email, 'Verified two-step code');
    saveDb(db);
    res.json({ authenticated: true, actor });
  });

  api.post('/admin/logout', (_req, res) => {
    clearSessionCookie(res, ADMIN_COOKIE);
    res.json({ ok: true });
  });

  api.get('/admin/overview', requireAdmin, (_req, res) => {
    const todayPrefix = new Date().toISOString().slice(0, 10);
    const todaysOrders = db.orders.filter((o) => o.createdAt.startsWith(todayPrefix));
    const todaysSalesNaira = todaysOrders
      .filter((o) => !['Cancelled', 'Refunded'].includes(o.status))
      .reduce((sum, o) => sum + o.totalNaira, 0);
    const waitingToPackCount = db.orders.filter(
      (o) => o.status === 'Paid' || o.status === 'Processing'
    ).length;

    const lowStockProducts = db.products.filter((p) => {
      if (!p.inStock) return true;
      const stocks = Object.values(p.variantStock || {});
      return stocks.some((qty) => qty <= 5);
    });

    const openComplaintsCount = db.complaints.filter(
      (c) => c.status !== 'Resolved' && c.status !== 'Closed'
    ).length;
    const pendingReviewsCount = db.reviews.filter((r) => r.status === 'Pending').length;
    const failedEmailOrders = db.orders.filter((o) =>
      (o.emailLog || []).some((e) => e.deliveryStatus === 'Failed')
    );

    res.json({
      todaysOrdersCount: todaysOrders.length,
      todaysSalesNaira,
      waitingToPackCount,
      lowStockCount: lowStockProducts.length,
      lowStockProducts: lowStockProducts.slice(0, 8),
      openComplaintsCount,
      pendingReviewsCount,
      failedEmailsCount: failedEmailOrders.length,
      failedEmailOrders: failedEmailOrders.map((o) => ({
        orderNumber: o.orderNumber,
        customerName: o.customerName,
        phone: o.phone,
        email: o.email,
      })),
    });
  });

  /* --------------------------- Admin Products --------------------------- */

  api.get('/admin/products', requireAdmin, (_req, res) => {
    res.json({ products: db.products.map(ensureProductDefaults) });
  });

  api.post('/admin/products', requireAdmin, (req, res) => {
    const actor = (req as Request & { adminActor: AdminActor }).adminActor;
    const name = String(req.body?.name || '').trim();
    const categorySlug = String(req.body?.categorySlug || db.categories[0]?.slug || 'bags-totes').trim();
    const categories = Array.isArray(req.body?.categories) && req.body.categories.length > 0
      ? req.body.categories.map(String)
      : [categorySlug];
    const priceNaira = Math.max(100, Number(req.body?.priceNaira || 0));
    const description = String(req.body?.description || '').trim();
    const shortNote = String(req.body?.shortNote || description.slice(0, 90)).trim();
    const images = Array.isArray(req.body?.images) && req.body.images.length > 0
      ? req.body.images.map(String).filter(Boolean)
      : [String(req.body?.image || '/src/assets/images/hero_bamsthetics_collection_1796988961552.jpg')];

    const options = Array.isArray(req.body?.options)
      ? (req.body.options as ProductOptionGroup[]).filter(
          (g) => g && g.name && Array.isArray(g.values) && g.values.length > 0
        )
      : undefined;
    const optionVariants = Array.isArray(req.body?.optionVariants)
      ? (req.body.optionVariants as ProductOptionVariant[]).map((ov) => ({
          id: ov.id || `var-${crypto.randomUUID().slice(0, 6)}`,
          options: ov.options || {},
          priceNaira: ov.priceNaira ? Math.max(100, Number(ov.priceNaira)) : undefined,
          stock: Math.max(0, Number(ov.stock ?? 0)),
          image: ov.image ? String(ov.image).trim() : undefined,
        }))
      : undefined;

    const variants =
      optionVariants && optionVariants.length > 0
        ? optionVariants.map((ov) => formatOptionLabelServer(ov.options))
        : Array.isArray(req.body?.variants) && req.body.variants.length > 0
          ? req.body.variants.map(String).filter(Boolean)
          : ['Standard'];
    const variantStock = (req.body?.variantStock as Record<string, number>) || {};
    const resolvedStock: Record<string, number> = {};
    if (optionVariants && optionVariants.length > 0) {
      for (const ov of optionVariants) {
        resolvedStock[formatOptionLabelServer(ov.options)] = ov.stock;
      }
    } else {
      const explicitStock =
        req.body?.stock !== undefined ? Math.max(0, Number(req.body.stock)) : undefined;
      for (const v of variants) {
        resolvedStock[v] = Math.max(0, Number(variantStock[v] ?? explicitStock ?? 10));
      }
    }

    const totalStock = Object.values(resolvedStock).reduce((s, n) => s + Math.max(0, n), 0);
    const soldOut = Boolean(req.body?.soldOut) || totalStock <= 0 || req.body?.inStock === false;

    if (!name || priceNaira <= 0) {
      res.status(400).json({ error: 'Product name and valid price are required.' });
      return;
    }
    const slugBase = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item';
    const id = db.products.some((p) => p.id === slugBase)
      ? `${slugBase}-${crypto.randomUUID().slice(0, 4)}`
      : slugBase;

    const created: ProductRecord = ensureProductDefaults({
      id,
      name,
      categorySlug: categories[0] || categorySlug,
      categories,
      priceNaira,
      image: images[0],
      images,
      shortNote,
      description: description || shortNote,
      variants,
      variantStock: resolvedStock,
      variantLabel: String(req.body?.variantLabel || options?.[0]?.name || 'Option').trim(),
      options,
      optionVariants,
      stock: totalStock,
      soldOut,
      statusNote: soldOut ? 'Sold Out' : String(req.body?.statusNote || 'New').trim(),
      dimensions: String(req.body?.dimensions || '').trim() || undefined,
      featured: Boolean(req.body?.featured),
      inStock: !soldOut,
      visible: req.body?.visible !== false,
      createdAt: new Date().toISOString(),
    });
    db.products.unshift(created);
    logAdminActivity(actor, 'Created product', created.name, `Price ₦${created.priceNaira.toLocaleString('en-NG')}`);
    saveDb(db);
    res.status(201).json({ product: created });
  });

  api.put('/admin/products/:id', requireAdmin, (req, res) => {
    const actor = (req as Request & { adminActor: AdminActor }).adminActor;
    const prod = db.products.find((p) => p.id === String(req.params.id));
    if (!prod) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }
    const prevPrice = prod.priceNaira;
    if (req.body?.name !== undefined) prod.name = String(req.body.name).trim();
    if (req.body?.categorySlug !== undefined) prod.categorySlug = String(req.body.categorySlug).trim();
    if (Array.isArray(req.body?.categories) && req.body.categories.length > 0) {
      const cats = req.body.categories.map(String).filter(Boolean);
      if (cats.length > 0) {
        prod.categories = cats;
        prod.categorySlug = cats[0];
      }
    }
    if (req.body?.priceNaira !== undefined) prod.priceNaira = Math.max(100, Number(req.body.priceNaira));
    if (req.body?.shortNote !== undefined) prod.shortNote = String(req.body.shortNote).trim();
    if (req.body?.description !== undefined) prod.description = String(req.body.description).trim();
    if (Array.isArray(req.body?.images) && req.body.images.length > 0) {
      const imgs = req.body.images.map(String).filter(Boolean);
      if (imgs.length > 0) {
        prod.images = imgs;
        prod.image = imgs[0];
      }
    } else if (req.body?.image !== undefined) {
      prod.image = String(req.body.image).trim();
    }
    if (req.body?.options !== undefined) {
      prod.options = Array.isArray(req.body.options) ? req.body.options : [];
    }
    if (req.body?.optionVariants !== undefined) {
      prod.optionVariants = Array.isArray(req.body.optionVariants)
        ? (req.body.optionVariants as ProductOptionVariant[]).map((ov) => ({
            id: ov.id || `var-${crypto.randomUUID().slice(0, 6)}`,
            options: ov.options || {},
            priceNaira: ov.priceNaira ? Math.max(100, Number(ov.priceNaira)) : undefined,
            stock: Math.max(0, Number(ov.stock ?? 0)),
            image: ov.image ? String(ov.image).trim() : undefined,
          }))
        : [];
    }
    if (Array.isArray(req.body?.variants) && req.body.variants.length > 0) {
      prod.variants = req.body.variants.map(String).filter(Boolean);
    }
    if (req.body?.variantStock !== undefined) {
      prod.variantStock = req.body.variantStock as Record<string, number>;
    }
    if (req.body?.stock !== undefined) {
      prod.stock = Math.max(0, Number(req.body.stock));
      if (!prod.optionVariants?.length && prod.variants?.length) {
        const nextStock: Record<string, number> = {};
        for (const v of prod.variants) nextStock[v] = prod.stock;
        prod.variantStock = nextStock;
      }
    }
    if (req.body?.soldOut !== undefined) {
      prod.soldOut = Boolean(req.body.soldOut);
      if (prod.soldOut) prod.inStock = false;
    }
    if (req.body?.statusNote !== undefined) prod.statusNote = String(req.body.statusNote).trim();
    if (req.body?.featured !== undefined) prod.featured = Boolean(req.body.featured);
    if (req.body?.visible !== undefined) prod.visible = Boolean(req.body.visible);
    if (req.body?.inStock !== undefined) {
      prod.inStock = Boolean(req.body.inStock);
      if (req.body?.soldOut === undefined) prod.soldOut = !prod.inStock;
    }

    const updated = ensureProductDefaults(prod);
    const idx = db.products.findIndex((p) => p.id === prod.id);
    if (idx !== -1) db.products[idx] = updated;

    const priceNote =
      prevPrice !== updated.priceNaira
        ? `Price changed ₦${prevPrice.toLocaleString('en-NG')} → ₦${updated.priceNaira.toLocaleString('en-NG')}`
        : 'Updated product details';
    logAdminActivity(actor, 'Updated product', updated.name, priceNote);
    saveDb(db);
    res.json({ product: updated });
  });

  api.delete('/admin/products/:id', requireAdmin, (req, res) => {
    const actor = (req as Request & { adminActor: AdminActor }).adminActor;
    const prod = db.products.find((p) => p.id === String(req.params.id));
    if (!prod) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }
    db.products = db.products.filter((p) => p.id !== prod.id);
    logAdminActivity(actor, 'Deleted product', prod.name, `Removed ${prod.id}`);
    saveDb(db);
    res.json({ ok: true });
  });

  api.post('/admin/products/bulk', requireAdmin, (req, res) => {
    const actor = (req as Request & { adminActor: AdminActor }).adminActor;
    const productIds = Array.isArray(req.body?.productIds) ? req.body.productIds.map(String) : [];
    const action = String(req.body?.action || '');
    const categorySlug = String(req.body?.categorySlug || '');
    let updatedCount = 0;

    db.products = db.products.map((p) => {
      if (!productIds.includes(p.id)) return p;
      updatedCount += 1;
      if (action === 'hide') return { ...p, visible: false };
      if (action === 'show') return { ...p, visible: true };
      if (action === 'sold_out') return { ...p, inStock: false, soldOut: true, stock: 0, statusNote: 'Sold Out' };
      if (action === 'change_category' && categorySlug) {
        return { ...p, categorySlug, categories: [categorySlug] };
      }
      if (action === 'add_to_category' && categorySlug) {
        const existing = Array.isArray(p.categories) && p.categories.length > 0 ? p.categories : [p.categorySlug];
        const nextCats = existing.includes(categorySlug) ? existing : [...existing, categorySlug];
        return { ...p, categories: nextCats };
      }
      return p;
    });
    logAdminActivity(actor, `Bulk products: ${action}`, `${updatedCount} item(s)`, categorySlug || action);
    saveDb(db);
    res.json({ updatedCount });
  });

  /* --------------------------- Admin Categories --------------------------- */

  api.get('/admin/categories', requireAdmin, (_req, res) => {
    const all = [...db.categories]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((c) => ({
        ...c,
        productCount: db.products.filter((p) => productMatchesCategory(p, c.slug)).length,
      }));
    res.json({ categories: all, redirects: db.categoryRedirects });
  });

  api.put('/admin/categories/reorder', requireAdmin, (req, res) => {
    const actor = (req as Request & { adminActor: AdminActor }).adminActor;
    const orderedIds: string[] = Array.isArray(req.body?.orderedIds)
      ? req.body.orderedIds.map(String)
      : [];
    if (orderedIds.length === 0) {
      res.status(400).json({ error: 'Ordered category list required.' });
      return;
    }
    orderedIds.forEach((idOrSlug: string, index: number) => {
      const cat = db.categories.find((c) => c.id === idOrSlug || c.slug === idOrSlug);
      if (cat) cat.sortOrder = index + 1;
    });
    logAdminActivity(actor, 'Reordered categories', `${orderedIds.length} categories`, 'Updated display order');
    saveDb(db);
    res.json({
      categories: [...db.categories].sort((a, b) => a.sortOrder - b.sortOrder),
    });
  });

  api.post('/admin/categories', requireAdmin, (req, res) => {
    const actor = (req as Request & { adminActor: AdminActor }).adminActor;
    const name = String(req.body?.name || '').trim();
    const rawSlug = String(req.body?.slug || name)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const description = String(req.body?.description || '').trim();
    const image = String(req.body?.image || '/src/assets/images/hero_bamsthetics_collection_1796988961552.jpg').trim();

    if (!name || !rawSlug) {
      res.status(400).json({ error: 'Category name is required.' });
      return;
    }
    if (db.categories.some((c) => c.slug === rawSlug)) {
      res.status(409).json({ error: 'A category with that slug already exists.' });
      return;
    }

    const created: CategoryRecord = {
      id: `cat-${rawSlug}`,
      slug: rawSlug,
      name,
      description,
      image,
      visible: req.body?.visible !== false,
      showWhenEmpty: Boolean(req.body?.showWhenEmpty),
      sortOrder: Number(req.body?.sortOrder || db.categories.length + 1),
    };
    // Clear any stale redirect pointing from the newly created slug
    if (db.categoryRedirects[rawSlug]) {
      delete db.categoryRedirects[rawSlug];
    }
    db.categories.push(created);
    logAdminActivity(actor, 'Created category', created.name, `/category/${created.slug}`);
    saveDb(db);
    res.status(201).json({ category: { ...created, productCount: 0 } });
  });

  api.put('/admin/categories/:id', requireAdmin, (req, res) => {
    const actor = (req as Request & { adminActor: AdminActor }).adminActor;
    const idOrSlug = String(req.params.id);
    const cat = db.categories.find((c) => c.id === idOrSlug || c.slug === idOrSlug);
    if (!cat) {
      res.status(404).json({ error: 'Category not found' });
      return;
    }
    const oldSlug = cat.slug;
    if (req.body?.slug !== undefined) {
      const nextSlug = String(req.body.slug)
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      if (!nextSlug) {
        res.status(400).json({ error: 'Category slug cannot be empty.' });
        return;
      }
      if (nextSlug !== oldSlug) {
        if (db.categories.some((c) => c.id !== cat.id && c.slug === nextSlug)) {
          res.status(409).json({ error: 'Another category already uses this link slug.' });
          return;
        }
        cat.slug = nextSlug;
        // Record redirect from oldSlug -> nextSlug and update chained redirects
        db.categoryRedirects[oldSlug] = nextSlug;
        for (const [k, v] of Object.entries(db.categoryRedirects)) {
          if (v === oldSlug && k !== nextSlug) {
            db.categoryRedirects[k] = nextSlug;
          }
        }
        delete db.categoryRedirects[nextSlug];
        // Update all products referencing oldSlug
        db.products = db.products.map((p) => {
          const nextPrimary = p.categorySlug === oldSlug ? nextSlug : p.categorySlug;
          const nextCats = (p.categories || [p.categorySlug]).map((s) =>
            s === oldSlug ? nextSlug : s
          );
          return { ...p, categorySlug: nextPrimary, categories: Array.from(new Set(nextCats)) };
        });
      }
    }

    if (req.body?.name !== undefined) cat.name = String(req.body.name).trim();
    if (req.body?.description !== undefined) cat.description = String(req.body.description).trim();
    if (req.body?.image !== undefined) cat.image = String(req.body.image).trim();
    if (req.body?.visible !== undefined) cat.visible = Boolean(req.body.visible);
    if (req.body?.showWhenEmpty !== undefined) cat.showWhenEmpty = Boolean(req.body.showWhenEmpty);
    if (req.body?.sortOrder !== undefined) cat.sortOrder = Number(req.body.sortOrder);

    logAdminActivity(
      actor,
      'Updated category',
      cat.name,
      oldSlug !== cat.slug ? `/category/${oldSlug} → /category/${cat.slug}` : cat.visible ? 'Visible' : 'Hidden'
    );
    saveDb(db);
    res.json({
      category: {
        ...cat,
        productCount: db.products.filter((p) => productMatchesCategory(p, cat.slug)).length,
      },
    });
  });

  api.delete('/admin/categories/:id', requireAdmin, (req, res) => {
    const actor = (req as Request & { adminActor: AdminActor }).adminActor;
    const idOrSlug = String(req.params.id);
    const cat = db.categories.find((c) => c.id === idOrSlug || c.slug === idOrSlug);
    if (!cat) {
      res.status(404).json({ error: 'Category not found' });
      return;
    }
    const count = db.products.filter((p) => productMatchesCategory(p, cat.slug)).length;
    if (count > 0) {
      res.status(409).json({
        error: `Cannot delete "${cat.name}" while ${count} product(s) are in this category. Move those products or hide the category instead.`,
      });
      return;
    }
    db.categories = db.categories.filter((c) => c.id !== cat.id);
    for (const [k, v] of Object.entries(db.categoryRedirects)) {
      if (v === cat.slug || k === cat.slug) delete db.categoryRedirects[k];
    }
    logAdminActivity(actor, 'Deleted category', cat.name, `Removed /category/${cat.slug}`);
    saveDb(db);
    res.json({ ok: true });
  });

  api.post('/admin/categories/:id/products', requireAdmin, (req, res) => {
    const actor = (req as Request & { adminActor: AdminActor }).adminActor;
    const idOrSlug = String(req.params.id);
    const cat = db.categories.find((c) => c.id === idOrSlug || c.slug === idOrSlug);
    if (!cat) {
      res.status(404).json({ error: 'Category not found' });
      return;
    }
    const productIds = Array.isArray(req.body?.productIds)
      ? req.body.productIds.map(String)
      : [];
    const mode = req.body?.mode === 'add' ? 'add' : 'move';
    let moved = 0;
    db.products = db.products.map((p) => {
      if (productIds.includes(p.id)) {
        moved += 1;
        if (mode === 'add') {
          const existing = Array.isArray(p.categories) && p.categories.length > 0 ? p.categories : [p.categorySlug];
          return {
            ...p,
            categories: existing.includes(cat.slug) ? existing : [...existing, cat.slug],
          };
        }
        return { ...p, categorySlug: cat.slug, categories: [cat.slug] };
      }
      return p;
    });
    logAdminActivity(actor, 'Assigned products', cat.name, `${mode === 'add' ? 'Added' : 'Moved'} ${moved} product(s)`);
    saveDb(db);
    res.json({ moved, categorySlug: cat.slug });
  });

  /* --------------------------- Admin Orders & Status Flow --------------------------- */

  const STATUS_RANK: Record<string, number> = {
    'Pending payment': 0,
    Paid: 1,
    Processing: 2,
    Shipped: 3,
    'Ready for pickup': 3,
    Delivered: 4,
    Cancelled: 5,
    Refunded: 6,
  };

  api.get('/admin/orders', requireAdmin, (req, res) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    const status = String(req.query.status || 'all').toLowerCase();
    const paid = String(req.query.paid || 'all').toLowerCase();
    const dateRange = String(req.query.date || 'all').toLowerCase();
    const now = Date.now();
    const todayPrefix = new Date().toISOString().slice(0, 10);

    const filtered = db.orders.filter((o) => {
      if (status !== 'all' && status && o.status.toLowerCase() !== status) return false;
      if (paid === 'paid' && !o.paystackVerified && o.status === 'Pending payment') return false;
      if (paid === 'unpaid' && o.status !== 'Pending payment') return false;
      if (dateRange === 'today' && !o.createdAt.startsWith(todayPrefix)) return false;
      if (dateRange === '7d' && now - new Date(o.createdAt).getTime() > 7 * 86400000) return false;
      if (dateRange === '30d' && now - new Date(o.createdAt).getTime() > 30 * 86400000) return false;
      if (!q) return true;
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.reference.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.phone.toLowerCase().includes(q) ||
        o.email.toLowerCase().includes(q)
      );
    });
    res.json({ orders: filtered });
  });

  api.get('/admin/orders/:id/status-preview', requireAdmin, (req, res) => {
    const id = String(req.params.id).toLowerCase();
    const order = db.orders.find(
      (o) => o.orderNumber.toLowerCase() === id || o.reference.toLowerCase() === id
    );
    if (!order) {
      res.status(404).json({ error: 'Order not found' });
      return;
    }
    const status = String(req.query.status || order.status);
    const message = String(req.query.message || '');
    const courier = String(req.query.courier || '');
    const trackingNote = String(req.query.trackingNote || '');
    const reason = String(req.query.reason || '');
    res.json({
      preview: buildStatusEmailPreview(order, status, message, {
        courier,
        trackingNote,
        reason,
      }),
    });
  });

  api.put('/admin/orders/:id/status', requireAdmin, (req, res) => {
    const actor = (req as Request & { adminActor: AdminActor }).adminActor;
    const id = String(req.params.id).toLowerCase();
    const order = db.orders.find(
      (o) => o.orderNumber.toLowerCase() === id || o.reference.toLowerCase() === id
    );
    if (!order) {
      res.status(404).json({ error: 'Order not found' });
      return;
    }

    const prevStatus = order.status;
    const nextStatus = String(req.body?.status || '').trim();
    const message = String(req.body?.message || '').trim().slice(0, 300);
    const courier = String(req.body?.courier || '').trim();
    const trackingNote = String(req.body?.trackingNote || '').trim();
    const reason = String(req.body?.reason || '').trim();
    const sendEmailRequested = req.body?.sendEmail !== false;

    if (!nextStatus) {
      res.status(400).json({ error: 'Status is required' });
      return;
    }

    const prevRank = STATUS_RANK[prevStatus] ?? 0;
    const nextRank = STATUS_RANK[nextStatus] ?? 0;
    const isBackward = nextRank < prevRank && prevStatus !== nextStatus;

    if (isBackward) {
      if (actor.role !== 'owner') {
        res.status(403).json({ error: 'Only the owner can move an order status backwards.' });
        return;
      }
      if (!reason) {
        res.status(400).json({ error: 'A written reason is required to move an order backwards.' });
        return;
      }
    }

    if (nextStatus === 'Shipped' && (!courier || !trackingNote)) {
      res.status(400).json({ error: 'Courier name and tracking number or note are required for Shipped orders.' });
      return;
    }
    if (nextStatus === 'Cancelled' && !reason) {
      res.status(400).json({ error: 'A cancellation reason is required.' });
      return;
    }
    if (nextStatus === 'Refunded' && actor.role !== 'owner') {
      res.status(403).json({ error: 'Only the owner can mark an order as refunded.' });
      return;
    }

    const lockedEmailOn = ['Shipped', 'Ready for pickup', 'Cancelled', 'Refunded'].includes(nextStatus);
    const sameStatus = prevStatus === nextStatus;
    const shouldSendEmail = !sameStatus && (lockedEmailOn || (isBackward ? req.body?.sendEmail === true : sendEmailRequested));

    const nowIso = new Date().toISOString();
    order.status = nextStatus;

    if (nextStatus === 'Shipped') {
      order.shippingDetails = {
        courier,
        trackingNote,
        shippedAt: nowIso,
      };
    } else if (nextStatus === 'Delivered') {
      order.shippingDetails = {
        courier: order.shippingDetails?.courier || courier || 'Studio Dispatch',
        trackingNote: order.shippingDetails?.trackingNote || trackingNote || 'Delivered to customer',
        shippedAt: order.shippingDetails?.shippedAt,
        deliveredAt: nowIso,
      };
    }

    const publicNoteParts: string[] = [];
    if (nextStatus === 'Shipped') publicNoteParts.push(`${courier}: ${trackingNote}`);
    if (nextStatus === 'Cancelled' && reason) publicNoteParts.push(`Reason: ${reason}`);
    if (message) publicNoteParts.push(message);

    order.timeline.push({
      label: nextStatus,
      completed: true,
      date: nowIso,
      note: publicNoteParts.join(' · ') || undefined,
    });

    if (!order.statusHistory) order.statusHistory = [];
    order.statusHistory.push({
      id: `hist-${crypto.randomUUID().slice(0, 8)}`,
      fromStatus: prevStatus,
      toStatus: nextStatus,
      changedBy: `${actor.name} (${actor.role})`,
      reason: reason || undefined,
      publicMessage: message || undefined,
      emailSent: shouldSendEmail,
      createdAt: nowIso,
    });

    if (shouldSendEmail) {
      const preview = buildStatusEmailPreview(order, nextStatus, message, {
        courier,
        trackingNote,
        reason,
      });
      order.emailLog.push({
        status: nextStatus,
        deliveryStatus: 'Sent',
        attempts: 1,
        sentAt: nowIso,
        subject: preview.subject,
        message: preview.body,
      });
    }

    logAdminActivity(
      actor,
      `Order ${nextStatus}`,
      `#${order.orderNumber}`,
      `${prevStatus} → ${nextStatus}${reason ? ` (${reason})` : ''}`
    );
    saveDb(db);
    res.json({ order });
  });

  api.post('/admin/orders/:id/notes', requireAdmin, (req, res) => {
    const actor = (req as Request & { adminActor: AdminActor }).adminActor;
    const id = String(req.params.id).toLowerCase();
    const order = db.orders.find(
      (o) => o.orderNumber.toLowerCase() === id || o.reference.toLowerCase() === id
    );
    if (!order) {
      res.status(404).json({ error: 'Order not found' });
      return;
    }
    const text = String(req.body?.text || '').trim();
    if (!text) {
      res.status(400).json({ error: 'Enter a private note.' });
      return;
    }
    if (!order.privateNotes) order.privateNotes = [];
    order.privateNotes.push({
      id: `note-${crypto.randomUUID().slice(0, 8)}`,
      author: actor.name,
      text,
      createdAt: new Date().toISOString(),
    });
    logAdminActivity(actor, 'Added private note', `#${order.orderNumber}`, text.slice(0, 80));
    saveDb(db);
    res.json({ order });
  });

  api.post('/admin/orders/:id/resend-email', requireAdmin, (req, res) => {
    const actor = (req as Request & { adminActor: AdminActor }).adminActor;
    const id = String(req.params.id).toLowerCase();
    const order = db.orders.find(
      (o) => o.orderNumber.toLowerCase() === id || o.reference.toLowerCase() === id
    );
    if (!order) {
      res.status(404).json({ error: 'Order not found' });
      return;
    }
    const nowIso = new Date().toISOString();
    const preview = buildStatusEmailPreview(order, order.status);
    order.emailLog.push({
      status: order.status,
      deliveryStatus: 'Sent',
      attempts: 1,
      sentAt: nowIso,
      subject: `${preview.subject} (Resent)`,
      message: preview.body,
    });
    logAdminActivity(actor, 'Resent order email', `#${order.orderNumber}`, order.email);
    saveDb(db);
    res.json({ ok: true, order });
  });

  api.post('/admin/orders/bulk-status', requireAdmin, (req, res) => {
    const actor = (req as Request & { adminActor: AdminActor }).adminActor;
    const orderIds = Array.isArray(req.body?.orderIds)
      ? req.body.orderIds.map((x: unknown) => String(x).toLowerCase())
      : [];
    const nextStatus = String(req.body?.status || '').trim();
    const courier = String(req.body?.courier || '').trim();
    const trackingNote = String(req.body?.trackingNote || '').trim();
    const sendEmail = req.body?.sendEmail !== false;

    if (!nextStatus || orderIds.length === 0) {
      res.status(400).json({ error: 'Select orders and a status.' });
      return;
    }
    if (!['Processing', 'Shipped', 'Delivered'].includes(nextStatus)) {
      res.status(400).json({ error: 'Bulk status updates support Processing, Shipped, or Delivered.' });
      return;
    }
    if (nextStatus === 'Shipped' && (!courier || !trackingNote)) {
      res.status(400).json({ error: 'Courier and tracking details are required when bulk-marking Shipped.' });
      return;
    }

    const nowIso = new Date().toISOString();
    let updatedCount = 0;
    for (const order of db.orders) {
      if (orderIds.includes(order.orderNumber.toLowerCase())) {
        const prev = order.status;
        if (prev === nextStatus) continue;
        order.status = nextStatus;
        if (nextStatus === 'Shipped') {
          order.shippingDetails = { courier, trackingNote, shippedAt: nowIso };
        }
        order.timeline.push({
          label: nextStatus,
          completed: true,
          date: nowIso,
          note: nextStatus === 'Shipped' ? `${courier}: ${trackingNote}` : undefined,
        });
        if (!order.statusHistory) order.statusHistory = [];
        order.statusHistory.push({
          id: `hist-${crypto.randomUUID().slice(0, 8)}`,
          fromStatus: prev,
          toStatus: nextStatus,
          changedBy: `${actor.name} (${actor.role})`,
          emailSent: sendEmail,
          createdAt: nowIso,
        });
        if (sendEmail) {
          const preview = buildStatusEmailPreview(order, nextStatus, '', {
            courier,
            trackingNote,
          });
          order.emailLog.push({
            status: nextStatus,
            deliveryStatus: 'Sent',
            attempts: 1,
            sentAt: nowIso,
            subject: preview.subject,
            message: preview.body,
          });
        }
        updatedCount += 1;
      }
    }
    logAdminActivity(actor, `Bulk order status: ${nextStatus}`, `${updatedCount} order(s)`, nextStatus);
    saveDb(db);
    res.json({ updatedCount });
  });

  /* --------------------------- Admin Transactions & Refunds (Owner Only) --------------------------- */

  api.get('/admin/transactions', requireAdmin, (_req, res) => {
    res.json({ transactions: db.transactions });
  });

  api.post('/admin/transactions/:id/refund', requireOwner, async (req, res) => {
    const actor = (req as Request & { adminActor: AdminActor }).adminActor;
    const txId = String(req.params.id);
    const tx = db.transactions.find((t) => t.id === txId || t.reference === txId);
    if (!tx) {
      res.status(404).json({ error: 'Transaction not found' });
      return;
    }
    const order = db.orders.find(
      (o) => o.orderNumber === tx.orderNumber || o.reference === tx.reference
    );
    const maxRefundable = order
      ? Math.max(0, order.totalNaira - (order.refundedNaira || 0))
      : tx.amountNaira;
    const amountNaira = Math.round(Number(req.body?.amountNaira || maxRefundable));
    const reason = String(req.body?.reason || '').trim() || 'Store refund';

    if (amountNaira <= 0 || amountNaira > maxRefundable) {
      res.status(400).json({ error: `Refund amount must be between ₦1 and ₦${maxRefundable.toLocaleString('en-NG')}.` });
      return;
    }

    const paystackSecret = process.env.PAYSTACK_SECRET_KEY?.trim();
    if (paystackSecret && order?.paystackVerified) {
      try {
        const resp = await fetch('https://api.paystack.co/refund', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${paystackSecret}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            transaction: tx.reference,
            amount: amountNaira * 100,
            customer_note: reason,
          }),
        });
        if (!resp.ok) {
          res.status(502).json({ error: 'Paystack rejected the refund request.' });
          return;
        }
      } catch {
        res.status(502).json({ error: 'Could not reach Paystack refund API.' });
        return;
      }
    }

    const nowIso = new Date().toISOString();
    const refundTx: TransactionRecord = {
      id: `tx-ref-${crypto.randomUUID().slice(0, 6)}`,
      reference: `REF-${tx.reference}`,
      orderNumber: tx.orderNumber,
      userId: tx.userId,
      email: tx.email,
      createdAt: nowIso,
      method: tx.method,
      amountNaira,
      status: 'Refunded',
    };
    db.transactions.unshift(refundTx);

    if (order) {
      order.refundedNaira = (order.refundedNaira || 0) + amountNaira;
      const isFullRefund = order.refundedNaira >= order.totalNaira;
      const prevStatus = order.status;
      if (isFullRefund) {
        order.status = 'Refunded';
      }
      order.timeline.push({
        label: isFullRefund ? 'Refunded' : 'Partial refund issued',
        completed: true,
        date: nowIso,
        note: `₦${amountNaira.toLocaleString('en-NG')} refunded (${reason})`,
      });
      if (!order.statusHistory) order.statusHistory = [];
      order.statusHistory.push({
        id: `hist-${crypto.randomUUID().slice(0, 8)}`,
        fromStatus: prevStatus,
        toStatus: isFullRefund ? 'Refunded' : prevStatus,
        changedBy: `${actor.name} (${actor.role})`,
        reason,
        emailSent: true,
        createdAt: nowIso,
      });
      const preview = buildStatusEmailPreview(order, 'Refunded', reason, {
        refundAmountNaira: amountNaira,
      });
      order.emailLog.push({
        status: 'Refunded',
        deliveryStatus: 'Sent',
        attempts: 1,
        sentAt: nowIso,
        subject: preview.subject,
        message: preview.body,
      });
    }

    logAdminActivity(
      actor,
      'Issued refund',
      `#${tx.orderNumber || tx.reference}`,
      `₦${amountNaira.toLocaleString('en-NG')} (${reason})`
    );
    saveDb(db);
    res.json({ refundTransaction: refundTx, order });
  });

  /* --------------------------- Admin Complaints --------------------------- */

  api.get('/admin/complaints', requireAdmin, (_req, res) => {
    const priority = (status: string) =>
      status === 'Received' ? 0 : status === 'In review' ? 1 : status === 'Awaiting your reply' ? 2 : 3;
    const sorted = [...db.complaints].sort((a, b) => {
      const pDiff = priority(a.status) - priority(b.status);
      if (pDiff !== 0) return pDiff;
      return a.createdAt.localeCompare(b.createdAt); // oldest unanswered first
    });
    res.json({ complaints: sorted });
  });

  api.post('/admin/complaints/:id/reply', requireAdmin, (req, res) => {
    const actor = (req as Request & { adminActor: AdminActor }).adminActor;
    const ref = String(req.params.id).toLowerCase();
    const complaint = db.complaints.find((c) => c.reference.toLowerCase() === ref);
    if (!complaint) {
      res.status(404).json({ error: 'Complaint not found' });
      return;
    }
    const text = String(req.body?.text || '').trim();
    const nextStatus = req.body?.status as ComplaintRecord['status'] | undefined;
    const orderNumber = req.body?.orderNumber !== undefined ? String(req.body.orderNumber).trim() : undefined;

    if (orderNumber !== undefined) complaint.orderNumber = orderNumber;
    if (nextStatus) complaint.status = nextStatus;
    if (text) {
      complaint.messages.push({
        id: `msg-${Date.now()}`,
        sender: 'shop',
        senderName: `${actor.name} (Bamsthetics.ng)`,
        text,
        createdAt: new Date().toISOString(),
      });
      if (!nextStatus) {
        complaint.status = 'Awaiting your reply';
      }
    }
    logAdminActivity(
      actor,
      'Updated complaint',
      complaint.reference,
      `Status: ${complaint.status}${text ? ' + reply sent' : ''}`
    );
    saveDb(db);
    res.json({ complaint });
  });

  /* --------------------------- Admin Customers --------------------------- */

  api.get('/admin/customers', requireAdmin, (req, res) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    const customers = db.users
      .filter((u) => {
        if (!q) return true;
        return (
          u.fullName.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.phone.toLowerCase().includes(q)
        );
      })
      .map((u) => {
        const custOrders = db.orders
          .filter((o) => o.userId === u.id || o.email.toLowerCase() === u.email.toLowerCase())
          .map(sanitizeOrderForCustomer);
        const custComplaints = db.complaints.filter(
          (c) => c.userId === u.id || c.email.toLowerCase() === u.email.toLowerCase()
        );
        return {
          ...sanitizeUser(u),
          orders: custOrders,
          complaints: custComplaints,
        };
      });
    res.json({ customers });
  });

  /* --------------------------- Admin Discounts (Owner Only) --------------------------- */

  api.get('/admin/discounts', requireAdmin, (_req, res) => {
    res.json({ discountCodes: db.discountCodes });
  });

  api.post('/admin/discounts', requireOwner, (req, res) => {
    const actor = (req as Request & { adminActor: AdminActor }).adminActor;
    const code = String(req.body?.code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    const type: DiscountCodeRecord['type'] =
      req.body?.type === 'fixed'
        ? 'fixed'
        : req.body?.type === 'free_delivery'
          ? 'free_delivery'
          : 'percent';
    const value = type === 'free_delivery' ? 0 : Math.max(1, Number(req.body?.value || 0));
    const freeDelivery = Boolean(req.body?.freeDelivery || type === 'free_delivery');
    const minSubtotalNaira = Math.max(0, Number(req.body?.minSubtotalNaira || 0));
    const startsAt = req.body?.startsAt ? String(req.body.startsAt).trim() : undefined;
    const endsAt = req.body?.endsAt ? String(req.body.endsAt).trim() : undefined;
    const maxUses = req.body?.maxUses ? Math.max(1, Number(req.body.maxUses)) : undefined;
    const oneUsePerCustomer = Boolean(req.body?.oneUsePerCustomer);
    const defaultLabel =
      type === 'free_delivery'
        ? 'Free delivery'
        : type === 'percent'
          ? `${value}% off${freeDelivery ? ' + free delivery' : ''}`
          : `₦${value.toLocaleString('en-NG')} off${freeDelivery ? ' + free delivery' : ''}`;
    const label = String(req.body?.label || '').trim() || defaultLabel;

    if (!code) {
      res.status(400).json({ error: 'Enter a valid promo code.' });
      return;
    }
    if (db.discountCodes.some((d) => d.code === code)) {
      res.status(409).json({ error: 'Discount code already exists.' });
      return;
    }
    const created: DiscountCodeRecord = {
      code,
      type,
      value,
      freeDelivery,
      minSubtotalNaira,
      startsAt: startsAt || undefined,
      endsAt: endsAt || undefined,
      maxUses,
      oneUsePerCustomer,
      usedByEmails: [],
      label,
      active: true,
      usesCount: 0,
      createdAt: new Date().toISOString(),
    };
    db.discountCodes.unshift(created);
    logAdminActivity(actor, 'Created discount code', code, label);
    saveDb(db);
    res.status(201).json({ discountCode: created });
  });

  api.put('/admin/discounts/:code', requireOwner, (req, res) => {
    const actor = (req as Request & { adminActor: AdminActor }).adminActor;
    const code = String(req.params.code).toUpperCase();
    const item = db.discountCodes.find((d) => d.code === code);
    if (!item) {
      res.status(404).json({ error: 'Discount code not found' });
      return;
    }
    if (req.body?.active !== undefined) item.active = Boolean(req.body.active);
    if (req.body?.freeDelivery !== undefined) item.freeDelivery = Boolean(req.body.freeDelivery);
    if (req.body?.startsAt !== undefined) item.startsAt = String(req.body.startsAt || '').trim() || undefined;
    if (req.body?.endsAt !== undefined) item.endsAt = String(req.body.endsAt || '').trim() || undefined;
    if (req.body?.maxUses !== undefined) {
      item.maxUses = req.body.maxUses ? Math.max(1, Number(req.body.maxUses)) : undefined;
    }
    if (req.body?.oneUsePerCustomer !== undefined) {
      item.oneUsePerCustomer = Boolean(req.body.oneUsePerCustomer);
    }
    logAdminActivity(actor, item.active ? 'Enabled discount code' : 'Paused discount code', code, item.label);
    saveDb(db);
    res.json({ discountCode: item });
  });

  /* --------------------------- Admin Reviews & Newsletter --------------------------- */

  api.get('/admin/reviews', requireAdmin, (_req, res) => {
    res.json({ reviews: db.reviews });
  });

  api.put('/admin/reviews/:id', requireAdmin, (req, res) => {
    const actor = (req as Request & { adminActor: AdminActor }).adminActor;
    const rev = db.reviews.find((r) => r.id === String(req.params.id));
    if (!rev) {
      res.status(404).json({ error: 'Review not found' });
      return;
    }
    if (req.body?.status) rev.status = req.body.status as ReviewRecord['status'];
    if (req.body?.reply !== undefined) rev.reply = String(req.body.reply).trim();
    logAdminActivity(actor, `Review ${rev.status}`, rev.productName, `By ${rev.authorName}`);
    saveDb(db);
    res.json({ review: rev });
  });

  api.get('/admin/newsletter', requireAdmin, (_req, res) => {
    res.json({ subscribers: db.newsletter });
  });

  api.get('/admin/newsletter/export.csv', requireAdmin, (_req, res) => {
    const rows = ['email,subscribed_at', ...db.newsletter.map((s) => `"${s.email}","${s.createdAt}"`)];
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="bamsthetics-newsletter.csv"');
    res.send(rows.join('\n'));
  });

  /* --------------------------- Admin Settings, Staff & Activity Log (Owner Only for Settings/Staff) --------------------------- */

  api.get('/admin/settings', requireAdmin, (_req, res) => {
    res.json({ settings: db.settings });
  });

  api.put('/admin/settings', requireOwner, (req, res) => {
    const actor = (req as Request & { adminActor: AdminActor }).adminActor;
    const s = req.body || {};
    db.settings = {
      ...db.settings,
      announcementBanner:
        s.announcementBanner !== undefined ? String(s.announcementBanner).trim() : db.settings.announcementBanner,
      holidayMode: s.holidayMode !== undefined ? Boolean(s.holidayMode) : db.settings.holidayMode,
      holidayMessage:
        s.holidayMessage !== undefined ? String(s.holidayMessage).trim() : db.settings.holidayMessage,
      contactEmail: s.contactEmail !== undefined ? String(s.contactEmail).trim() : db.settings.contactEmail,
      whatsappNumber:
        s.whatsappNumber !== undefined ? String(s.whatsappNumber).trim() : db.settings.whatsappNumber,
      instagramHandle:
        s.instagramHandle !== undefined ? String(s.instagramHandle).trim() : db.settings.instagramHandle,
      complaintReplyEstimate:
        s.complaintReplyEstimate !== undefined
          ? String(s.complaintReplyEstimate).trim()
          : db.settings.complaintReplyEstimate,
      ownerTwoStepEnabled:
        s.ownerTwoStepEnabled !== undefined
          ? Boolean(s.ownerTwoStepEnabled)
          : db.settings.ownerTwoStepEnabled,
      deliveryZones: Array.isArray(s.deliveryZones) ? s.deliveryZones : db.settings.deliveryZones,
    };
    logAdminActivity(
      actor,
      'Updated store settings',
      'Settings',
      db.settings.holidayMode ? 'Holiday mode ON' : 'Store open'
    );
    saveDb(db);
    res.json({ settings: db.settings });
  });

  api.get('/admin/staff', requireOwner, (_req, res) => {
    res.json({
      staff: db.adminUsers.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        active: u.active,
        createdAt: u.createdAt,
      })),
    });
  });

  api.post('/admin/staff', requireOwner, async (req, res) => {
    const actor = (req as Request & { adminActor: AdminActor }).adminActor;
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const role = req.body?.role === 'owner' ? 'owner' : 'staff';
    const password = String(req.body?.password || '');

    if (!name || !isValidEmail(email) || password.length < 8) {
      res.status(400).json({ error: 'Name, valid email, and password (at least 8 characters) are required.' });
      return;
    }
    if (db.adminUsers.some((u) => u.email === email)) {
      res.status(409).json({ error: 'An admin account with this email already exists.' });
      return;
    }
    const { hash, salt } = await hashPasswordScrypt(password);
    const created: AdminUserRecord = {
      id: `adm-${crypto.randomUUID().slice(0, 8)}`,
      name,
      email,
      role,
      passwordHash: hash,
      passwordSalt: salt,
      active: true,
      createdAt: new Date().toISOString(),
    };
    db.adminUsers.push(created);
    logAdminActivity(actor, `Added ${role} account`, created.email, created.name);
    saveDb(db);
    res.status(201).json({
      staff: {
        id: created.id,
        name: created.name,
        email: created.email,
        role: created.role,
        active: created.active,
        createdAt: created.createdAt,
      },
    });
  });

  api.put('/admin/staff/:id', requireOwner, (req, res) => {
    const actor = (req as Request & { adminActor: AdminActor }).adminActor;
    const staff = db.adminUsers.find((u) => u.id === String(req.params.id));
    if (!staff) {
      res.status(404).json({ error: 'Staff account not found' });
      return;
    }
    if (staff.id === actor.id && req.body?.active === false) {
      res.status(400).json({ error: 'You cannot deactivate your own current session.' });
      return;
    }
    if (req.body?.active !== undefined) staff.active = Boolean(req.body.active);
    logAdminActivity(actor, staff.active ? 'Enabled staff account' : 'Disabled staff account', staff.email, staff.name);
    saveDb(db);
    res.json({ ok: true });
  });

  api.get('/admin/activity', requireAdmin, (_req, res) => {
    res.json({ activityLog: db.activityLog });
  });

  app.use('/api', api);

  app.get('/sitemap.xml', (req, res) => {
    const proto = req.get('x-forwarded-proto') || req.protocol || 'https';
    const host = req.get('x-forwarded-host') || req.get('host') || 'bamsthetics.ng';
    const baseUrl = `${proto}://${host}`;
    const visibleCategories = db.categories
      .filter((c) => c.visible)
      .filter((c) => {
        const count = db.products.filter(
          (p) => p.visible !== false && productMatchesCategory(p, c.slug)
        ).length;
        return count > 0 || Boolean(c.showWhenEmpty);
      });
    const visibleCatSlugs = new Set(db.categories.filter((c) => c.visible).map((c) => c.slug));
    const visibleProducts = db.products.filter((p) => {
      if (p.visible === false) return false;
      const cats = p.categories && p.categories.length > 0 ? p.categories : [p.categorySlug];
      return cats.some((slug) => visibleCatSlugs.has(slug));
    });

    const urls = [
      `${baseUrl}/`,
      `${baseUrl}/#/shop`,
      `${baseUrl}/#/about`,
      `${baseUrl}/#/delivery`,
      `${baseUrl}/#/contact`,
      ...visibleCategories.map((c) => `${baseUrl}/#/category/${c.slug}`),
      ...visibleProducts.map((p) => `${baseUrl}/#/product/${p.id}`),
    ];

    const xml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...urls.map((u) => `  <url><loc>${u.replace(/&/g, '&amp;')}</loc></url>`),
      '</urlset>',
    ].join('\n');

    res.type('application/xml').send(xml);
  });

  app.get('/robots.txt', (req, res) => {
    const proto = req.get('x-forwarded-proto') || req.protocol || 'https';
    const host = req.get('x-forwarded-host') || req.get('host') || 'bamsthetics.ng';
    res.type('text/plain').send(
      `User-agent: *\nDisallow: /admin\nSitemap: ${proto}://${host}/sitemap.xml\n`
    );
  });

  app.use(['/admin', '/admin/*'], (_req, res, next) => {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    next();
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Bamsthetics.ng server listening on port ${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
