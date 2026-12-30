export interface PageSeoInput {
  title: string;
  description?: string;
  canonicalPath?: string;
  ogImage?: string;
  noindex?: boolean;
  jsonLd?: Record<string, unknown> | null;
}

const DEFAULT_DESCRIPTION =
  'Curated cute bags, insulated tumblers, mini books, vanity purses, and accessories from Abeokuta, Ogun State. Checkout securely with Flutterwave across Nigeria.';

function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
  if (typeof document === 'undefined') return;
  let tag = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attr, key);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

function removeMeta(attr: 'name' | 'property', key: string): void {
  if (typeof document === 'undefined') return;
  const tag = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (tag) tag.remove();
}

export function applyPageSeo(input: PageSeoInput): void {
  if (typeof document === 'undefined') return;

  const fullTitle = input.title.includes('Bamsthetics.ng')
    ? input.title
    : `${input.title} | Bamsthetics.ng`;
  document.title = fullTitle;

  const description = (input.description || DEFAULT_DESCRIPTION).trim().slice(0, 160);
  const origin =
    typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : 'https://bamsthetics.ng';

  const canonicalPath = input.canonicalPath || '/';
  const canonicalUrl = canonicalPath.startsWith('http')
    ? canonicalPath
    : `${origin}${canonicalPath.startsWith('/') ? canonicalPath : `/${canonicalPath}`}`;

  const rawImage = input.ogImage || '/og-image.svg';
  const imageUrl = rawImage.startsWith('http')
    ? rawImage
    : `${origin}${rawImage.startsWith('/') ? rawImage : `/${rawImage}`}`;

  upsertMeta('name', 'description', description);
  upsertMeta('property', 'og:title', fullTitle);
  upsertMeta('property', 'og:description', description);
  upsertMeta('property', 'og:image', imageUrl);
  upsertMeta('property', 'og:url', canonicalUrl);
  upsertMeta('name', 'twitter:title', fullTitle);
  upsertMeta('name', 'twitter:description', description);
  upsertMeta('name', 'twitter:image', imageUrl);

  let canonicalLink = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!canonicalLink) {
    canonicalLink = document.createElement('link');
    canonicalLink.setAttribute('rel', 'canonical');
    document.head.appendChild(canonicalLink);
  }
  canonicalLink.setAttribute('href', canonicalUrl);

  if (input.noindex) {
    upsertMeta('name', 'robots', 'noindex, nofollow');
  } else {
    removeMeta('name', 'robots');
  }

  const ldId = 'bamsthetics-jsonld';
  const existingLd = document.getElementById(ldId);
  if (input.jsonLd) {
    const script =
      (existingLd as HTMLScriptElement | null) || document.createElement('script');
    script.id = ldId;
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify(input.jsonLd);
    if (!existingLd) {
      document.head.appendChild(script);
    }
  } else if (existingLd) {
    existingLd.remove();
  }
}
