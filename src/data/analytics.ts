import { CONFIG } from './store';

export type CookieConsentChoice = 'accepted' | 'declined' | null;

const CONSENT_KEY = 'bamsthetics_cookie_consent_v1';
const UTM_KEY = 'bamsthetics_utm_v1';

export interface UtmAttribution {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
  capturedAt?: string;
}

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    fbq?: (...args: unknown[]) => void;
    _fbq?: unknown;
    __bamstheticsAnalyticsInit?: { gaId?: string; pixelId?: string };
  }
}

export function getCookieConsent(): CookieConsentChoice {
  try {
    const raw = window.localStorage.getItem(CONSENT_KEY);
    if (raw === 'accepted' || raw === 'declined') return raw;
  } catch {
    // Ignore storage read failures
  }
  return null;
}

export function setCookieConsent(choice: 'accepted' | 'declined'): void {
  try {
    window.localStorage.setItem(CONSENT_KEY, choice);
  } catch {
    // Ignore storage write failures
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('bamsthetics:consent-changed', { detail: { choice } })
    );
  }
}

export function captureUtmParams(): UtmAttribution | null {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const hashQuery = window.location.hash.includes('?')
      ? new URLSearchParams(window.location.hash.split('?')[1])
      : null;

    const pick = (key: string): string | undefined =>
      params.get(key)?.trim() || hashQuery?.get(key)?.trim() || undefined;

    const utm: UtmAttribution = {
      utm_source: pick('utm_source'),
      utm_medium: pick('utm_medium'),
      utm_campaign: pick('utm_campaign'),
      utm_content: pick('utm_content'),
      utm_term: pick('utm_term'),
    };

    if (
      utm.utm_source ||
      utm.utm_medium ||
      utm.utm_campaign ||
      utm.utm_content ||
      utm.utm_term
    ) {
      const stored: UtmAttribution = {
        ...utm,
        capturedAt: new Date().toISOString(),
      };
      window.sessionStorage.setItem(UTM_KEY, JSON.stringify(stored));
      return stored;
    }

    const existing = window.sessionStorage.getItem(UTM_KEY);
    return existing ? (JSON.parse(existing) as UtmAttribution) : null;
  } catch {
    return null;
  }
}

export function getStoredUtmParams(): UtmAttribution | null {
  if (typeof window === 'undefined') return null;
  try {
    const existing = window.sessionStorage.getItem(UTM_KEY);
    return existing ? (JSON.parse(existing) as UtmAttribution) : null;
  } catch {
    return null;
  }
}

export function initAnalyticsIfConsented(ids?: {
  gaMeasurementId?: string;
  metaPixelId?: string;
}): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (getCookieConsent() !== 'accepted') return;

  const gaId = (ids?.gaMeasurementId || CONFIG.gaMeasurementId || '').trim();
  const pixelId = (ids?.metaPixelId || CONFIG.metaPixelId || '').trim();
  const prev = window.__bamstheticsAnalyticsInit || {};

  if (gaId && prev.gaId !== gaId && !document.getElementById('bamsthetics-ga4-script')) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag(...args: unknown[]) {
      window.dataLayer?.push(args);
    };
    window.gtag('js', new Date());
    window.gtag('config', gaId, { send_page_view: false, anonymize_ip: true });

    const script = document.createElement('script');
    script.id = 'bamsthetics-ga4-script';
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`;
    document.head.appendChild(script);
    prev.gaId = gaId;
  }

  if (pixelId && prev.pixelId !== pixelId && !document.getElementById('bamsthetics-meta-pixel')) {
    const fbqStub = function fbq(...args: unknown[]) {
      (fbqStub as unknown as { queue: unknown[] }).queue.push(args);
    } as unknown as {
      (...args: unknown[]): void;
      queue: unknown[];
      loaded: boolean;
      version: string;
    };
    fbqStub.queue = [];
    fbqStub.loaded = true;
    fbqStub.version = '2.0';
    window.fbq = fbqStub;
    window._fbq = fbqStub;

    const script = document.createElement('script');
    script.id = 'bamsthetics-meta-pixel';
    script.async = true;
    script.src = 'https://connect.facebook.net/en_US/fbevents.js';
    document.head.appendChild(script);

    window.fbq('init', pixelId);
    prev.pixelId = pixelId;
  }

  window.__bamstheticsAnalyticsInit = prev;
}

function getUtmPayload(): Record<string, string> {
  const utm = getStoredUtmParams();
  if (!utm) return {};
  const payload: Record<string, string> = {};
  if (utm.utm_source) payload.campaign_source = utm.utm_source;
  if (utm.utm_medium) payload.campaign_medium = utm.utm_medium;
  if (utm.utm_campaign) payload.campaign_name = utm.utm_campaign;
  if (utm.utm_content) payload.campaign_content = utm.utm_content;
  return payload;
}

export function trackPageView(pagePath: string, pageTitle: string): void {
  if (getCookieConsent() !== 'accepted') return;
  if (typeof window === 'undefined') return;
  const utm = getUtmPayload();
  if (window.gtag) {
    window.gtag('event', 'page_view', {
      page_title: pageTitle,
      page_path: pagePath,
      ...utm,
    });
  }
  if (window.fbq) {
    window.fbq('track', 'PageView');
  }
}

export function trackViewItem(item: {
  id: string;
  name: string;
  category?: string;
  priceNaira: number;
}): void {
  if (getCookieConsent() !== 'accepted' || typeof window === 'undefined') return;
  if (window.gtag) {
    window.gtag('event', 'view_item', {
      currency: 'NGN',
      value: item.priceNaira,
      items: [
        {
          item_id: item.id,
          item_name: item.name,
          item_category: item.category || 'Accessories',
          price: item.priceNaira,
        },
      ],
    });
  }
  if (window.fbq) {
    window.fbq('track', 'ViewContent', {
      content_ids: [item.id],
      content_name: item.name,
      content_type: 'product',
      currency: 'NGN',
      value: item.priceNaira,
    });
  }
}

export function trackAddToCart(item: {
  id: string;
  name: string;
  category?: string;
  variant?: string;
  priceNaira: number;
  quantity: number;
}): void {
  if (getCookieConsent() !== 'accepted' || typeof window === 'undefined') return;
  const value = item.priceNaira * item.quantity;
  if (window.gtag) {
    window.gtag('event', 'add_to_cart', {
      currency: 'NGN',
      value,
      items: [
        {
          item_id: item.id,
          item_name: item.name,
          item_category: item.category || 'Accessories',
          item_variant: item.variant || undefined,
          price: item.priceNaira,
          quantity: item.quantity,
        },
      ],
    });
  }
  if (window.fbq) {
    window.fbq('track', 'AddToCart', {
      content_ids: [item.id],
      content_name: item.name,
      content_type: 'product',
      currency: 'NGN',
      value,
    });
  }
}

export function trackBeginCheckout(payload: {
  valueNaira: number;
  items: Array<{ id: string; name: string; priceNaira: number; quantity: number }>;
}): void {
  if (getCookieConsent() !== 'accepted' || typeof window === 'undefined') return;
  if (window.gtag) {
    window.gtag('event', 'begin_checkout', {
      currency: 'NGN',
      value: payload.valueNaira,
      ...getUtmPayload(),
      items: payload.items.map((i) => ({
        item_id: i.id,
        item_name: i.name,
        price: i.priceNaira,
        quantity: i.quantity,
      })),
    });
  }
  if (window.fbq) {
    window.fbq('track', 'InitiateCheckout', {
      content_ids: payload.items.map((i) => i.id),
      num_items: payload.items.reduce((sum, i) => sum + i.quantity, 0),
      currency: 'NGN',
      value: payload.valueNaira,
    });
  }
}

export function trackPurchase(payload: {
  orderNumber: string;
  totalNaira: number;
  deliveryFeeNaira: number;
  items: Array<{ id: string; name: string; priceNaira: number; quantity: number }>;
}): void {
  // Strictly consent-gated and zero PII (no name, email, phone, or address)
  if (getCookieConsent() !== 'accepted' || typeof window === 'undefined') return;
  if (window.gtag) {
    window.gtag('event', 'purchase', {
      transaction_id: payload.orderNumber,
      currency: 'NGN',
      value: payload.totalNaira,
      shipping: payload.deliveryFeeNaira,
      ...getUtmPayload(),
      items: payload.items.map((i) => ({
        item_id: i.id,
        item_name: i.name,
        price: i.priceNaira,
        quantity: i.quantity,
      })),
    });
  }
  if (window.fbq) {
    window.fbq('track', 'Purchase', {
      content_ids: payload.items.map((i) => i.id),
      content_type: 'product',
      num_items: payload.items.reduce((sum, i) => sum + i.quantity, 0),
      currency: 'NGN',
      value: payload.totalNaira,
    });
  }
}
