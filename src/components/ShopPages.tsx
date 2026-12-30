import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Heart,
  ImagePlus,
  Instagram,
  Mail,
  MapPin,
  MessageCircle,
  Minus,
  Plus,
  Search,
  Shuffle,
  ShoppingBag,
  X,
} from 'lucide-react';
import { useShippingZones } from '../data/useShipping';
import { DEFAULT_PRODUCT_WEIGHT_GRAMS, formatWeight } from '../data/weight';
import { useAuth } from '../context/AuthContext';
import {
  CONFIG,
  Category,
  DELIVERY_ZONES,
  Product,
  ReviewRecord,
  apiFetch,
  formatNaira,
  formatOptionVariantLabel,
  formatReviewerDisplayName,
  getCategoryBySlug,
  getProductAvailableStock,
  getProductById,
  isProductSoldOut,
  resolveProductUnitPrice,
} from '../data/store';
import { trackViewItem } from '../data/analytics';
import { applyPageSeo } from '../data/seo';
import { BrandMonogram, ProductImage } from './BrandMark';
import { ProductCard } from './ProductCard';

interface SharedPageProps {
  onNavigate: (hash: string) => void;
  onAddToCart: (
    product: Product,
    variant: string,
    quantity: number,
    variantId?: string
  ) => void;
}

const DISCOVER_STORAGE_KEY = 'bamsthetics_discover_mix_v1';

// Clear previous visit's random mix on a genuine browser reload so refresh gets a fresh mix,
// while in-app navigation + browser Back keeps the remembered mix.
let reloadHandled = false;
function consumeReloadFlag(): boolean {
  if (reloadHandled) return false;
  reloadHandled = true;
  try {
    const nav = performance.getEntriesByType?.('navigation')?.[0] as
      | PerformanceNavigationTiming
      | undefined;
    if (nav?.type === 'reload') {
      sessionStorage.removeItem(DISCOVER_STORAGE_KEY);
      return true;
    }
  } catch {
    // Ignore storage/performance errors
  }
  return false;
}

/* -------------------------------------------------------------------------- */
/* 1. Home & Shop View                                                        */
/* -------------------------------------------------------------------------- */

export const HomeView: React.FC<
  SharedPageProps & {
    scrollToShopSignal: number;
    requestedSort?: string;
    initialQuery?: string;
    initialMinPrice?: string;
    initialMaxPrice?: string;
    initialInStock?: boolean;
    isShop?: boolean;
  }
> = ({
  onNavigate,
  onAddToCart,
  requestedSort,
  initialQuery,
  initialMinPrice,
  initialMaxPrice,
  initialInStock,
}) => {
  const shippingZones = useShippingZones();
  const { categories, products, storeSettings, catalogError, refreshCatalog } = useAuth();
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState(initialQuery || '');
  const [shopSort, setShopSort] = useState<
    'featured' | 'newest' | 'bestsellers' | 'price_asc' | 'price_desc'
  >('featured');
  const [minPrice, setMinPrice] = useState(initialMinPrice || '');
  const [maxPrice, setMaxPrice] = useState(initialMaxPrice || '');
  const [inStockOnly, setInStockOnly] = useState(Boolean(initialInStock));
  const [shopPage, setShopPage] = useState(1);
  const [shopResults, setShopResults] = useState<Product[] | null>(null);
  const [shopTotal, setShopTotal] = useState<number>(0);
  const [shopHasMore, setShopHasMore] = useState<boolean>(false);
  const [shopLoading, setShopLoading] = useState<boolean>(false);
  const [shopError, setShopError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);

  const [newArrivals, setNewArrivals] = useState<Product[] | null>(null);
  const [bestsellers, setBestsellers] = useState<Product[] | null>(null);
  const [discoverItems, setDiscoverItems] = useState<Product[]>([]);
  const [discoverLoading, setDiscoverLoading] = useState<boolean>(true);
  const [shuffling, setShuffling] = useState<boolean>(false);

  // Home 1-line newsletter state
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterLoading, setNewsletterLoading] = useState(false);
  const [newsletterSuccess, setNewsletterSuccess] = useState('');
  const [newsletterCode, setNewsletterCode] = useState('');
  const [newsletterError, setNewsletterError] = useState('');

  useEffect(() => {
    if (
      requestedSort === 'newest' ||
      requestedSort === 'bestsellers' ||
      requestedSort === 'price_asc' ||
      requestedSort === 'price_desc' ||
      requestedSort === 'featured'
    ) {
      setShopSort(requestedSort);
    }
  }, [requestedSort]);

  useEffect(() => {
    if (typeof initialQuery === 'string') {
      setSearchQuery(initialQuery);
      setShopPage(1);
    }
  }, [initialQuery]);

  useEffect(() => {
    if (typeof initialMinPrice === 'string') setMinPrice(initialMinPrice);
  }, [initialMinPrice]);

  useEffect(() => {
    if (typeof initialMaxPrice === 'string') setMaxPrice(initialMaxPrice);
  }, [initialMaxPrice]);

  useEffect(() => {
    if (typeof initialInStock === 'boolean') setInStockOnly(initialInStock);
  }, [initialInStock]);

  const syncShopQueryToUrl = useCallback(
    (next: {
      q?: string;
      sort?: string;
      minPrice?: string;
      maxPrice?: string;
      inStock?: boolean;
    }) => {
      const params = new URLSearchParams();
      const qVal = (next.q ?? searchQuery).trim();
      const sortVal = next.sort ?? shopSort;
      const minVal = (next.minPrice ?? minPrice).trim();
      const maxVal = (next.maxPrice ?? maxPrice).trim();
      const stockVal = next.inStock ?? inStockOnly;
      if (qVal) params.set('q', qVal);
      if (sortVal && sortVal !== 'featured') params.set('sort', sortVal);
      if (minVal) params.set('minPrice', minVal);
      if (maxVal) params.set('maxPrice', maxVal);
      if (stockVal) params.set('inStock', 'true');
      const qs = params.toString();
      const targetHash = qs ? `#/shop?${qs}` : '#/shop';
      if (window.location.hash.startsWith('#/shop') || qs) {
        window.history.replaceState(null, '', targetHash);
      }
    },
    [searchQuery, shopSort, minPrice, maxPrice, inStockOnly]
  );

  // Load New arrivals (4) + Bestsellers (4) + Discover something new (8)
  useEffect(() => {
    let active = true;
    const isReload = consumeReloadFlag();

    async function loadSections() {
      const [newRes, bestRes] = await Promise.all([
        apiFetch<{ products: Product[] }>('/products/new?count=4'),
        apiFetch<{ products: Product[] }>('/products/bestsellers?count=4'),
      ]);

      if (!active) return;

      const resolvedNew =
        newRes.ok && newRes.data?.products
          ? newRes.data.products
          : products.filter((p) => !isProductSoldOut(p)).slice(-4).reverse();

      const resolvedBest =
        bestRes.ok && bestRes.data?.products
          ? bestRes.data.products
          : products
              .filter(
                (p) => !isProductSoldOut(p) && (p.featured || p.statusNote === 'Best Seller')
              )
              .slice(0, 4);

      setNewArrivals(resolvedNew);
      setBestsellers(resolvedBest);

      const excludeIds = Array.from(
        new Set([...resolvedNew.map((p) => p.id), ...resolvedBest.map((p) => p.id)])
      );

      // Restore cached visit selection if not a reload
      if (!isReload) {
        try {
          const cached = sessionStorage.getItem(DISCOVER_STORAGE_KEY);
          if (cached) {
            const parsedIds = JSON.parse(cached) as string[];
            if (Array.isArray(parsedIds) && parsedIds.length > 0) {
              const restored = parsedIds
                .map((id) => products.find((p) => p.id === id))
                .filter(
                  (p): p is Product =>
                    Boolean(p) && !isProductSoldOut(p!) && !excludeIds.includes(p!.id)
                );
              if (restored.length > 0) {
                setDiscoverItems(restored);
                setDiscoverLoading(false);
                return;
              }
            }
          }
        } catch {
          // Ignore sessionStorage errors
        }
      }

      const params = new URLSearchParams({
        count: '8',
        max_per_category: '3',
        exclude: excludeIds.join(','),
      });
      const randRes = await apiFetch<{ products: Product[] }>(
        `/products/random?${params.toString()}`
      );
      if (!active) return;
      if (randRes.ok && randRes.data?.products) {
        setDiscoverItems(randRes.data.products);
        try {
          sessionStorage.setItem(
            DISCOVER_STORAGE_KEY,
            JSON.stringify(randRes.data.products.map((p) => p.id))
          );
        } catch {
          // Ignore storage quota errors
        }
      }
      setDiscoverLoading(false);
    }

    loadSections();
    return () => {
      active = false;
    };
  }, [products]);

  // Fetch paginated/filtered shop grid from /products/search
  useEffect(() => {
    let active = true;
    setShopLoading(true);
    setShopError(null);
    const params = new URLSearchParams({
      sort: shopSort,
      page: String(shopPage),
      limit: '12',
    });
    if (searchQuery.trim()) params.set('q', searchQuery.trim());
    if (selectedCategory !== 'all') params.set('category', selectedCategory);
    if (minPrice.trim()) params.set('minPrice', minPrice.trim());
    if (maxPrice.trim()) params.set('maxPrice', maxPrice.trim());
    if (inStockOnly) params.set('inStock', 'true');

    apiFetch<{
      products: Product[];
      total: number;
      hasMore: boolean;
    }>(`/products/search?${params.toString()}`).then((res) => {
      if (!active) return;
      setShopLoading(false);
      if (res.ok && res.data) {
        setShopResults((prev) =>
          shopPage === 1 || !prev
            ? res.data!.products
            : [...prev, ...res.data!.products.filter((np) => !prev.some((ep) => ep.id === np.id))]
        );
        setShopTotal(res.data.total);
        setShopHasMore(res.data.hasMore);
      } else if (!res.ok) {
        setShopError(res.error || 'Could not load shop items.');
      }
    });

    return () => {
      active = false;
    };
  }, [searchQuery, selectedCategory, shopSort, minPrice, maxPrice, inStockOnly, shopPage, retryTick]);

  const handleShuffle = useCallback(async () => {
    setShuffling(true);
    const excludeIds = Array.from(
      new Set([
        ...(newArrivals ?? []).map((p) => p.id),
        ...(bestsellers ?? []).map((p) => p.id),
      ])
    );
    const avoidIds = discoverItems.map((p) => p.id);
    const params = new URLSearchParams({
      count: '8',
      max_per_category: '3',
      exclude: excludeIds.join(','),
      avoid_repeat: avoidIds.join(','),
    });
    const res = await apiFetch<{ products: Product[] }>(
      `/products/random?${params.toString()}`
    );
    setShuffling(false);
    if (res.ok && res.data?.products) {
      setDiscoverItems(res.data.products);
      try {
        sessionStorage.setItem(
          DISCOVER_STORAGE_KEY,
          JSON.stringify(res.data.products.map((p) => p.id))
        );
      } catch {
        // Ignore storage errors
      }
    }
  }, [newArrivals, bestsellers, discoverItems]);

  const fallbackFilteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const min = Number(minPrice || 0);
    const max = Number(maxPrice || 0);
    const list = products.filter((p) => {
      const matchesCat =
        selectedCategory === 'all' ||
        p.categorySlug === selectedCategory ||
        Boolean(p.categories?.includes(selectedCategory));
      const matchesStock = !inStockOnly || !isProductSoldOut(p);
      const matchesMin = !min || p.priceNaira >= min;
      const matchesMax = !max || p.priceNaira <= max;
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.shortNote.toLowerCase().includes(q) ||
        (getCategoryBySlug(p.categorySlug, categories)?.name.toLowerCase().includes(q) ??
          false);
      return matchesCat && matchesStock && matchesMin && matchesMax && matchesQuery;
    });

    if (shopSort === 'price_asc') {
      return [...list].sort((a, b) => a.priceNaira - b.priceNaira);
    }
    if (shopSort === 'price_desc') {
      return [...list].sort((a, b) => b.priceNaira - a.priceNaira);
    }
    if (shopSort === 'newest') {
      return [...list].sort((a, b) =>
        (b.createdAt || '').localeCompare(a.createdAt || '')
      );
    }
    return [...list].sort(
      (a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured))
    );
  }, [products, categories, selectedCategory, searchQuery, shopSort, minPrice, maxPrice, inStockOnly]);

  const displayedShopProducts = shopResults ?? fallbackFilteredProducts.slice(0, shopPage * 12);
  const displayedShopTotal = shopResults ? shopTotal : fallbackFilteredProducts.length;
  const displayedHasMore = shopResults
    ? shopHasMore
    : displayedShopProducts.length < fallbackFilteredProducts.length;

  const visibleCategories = useMemo(
    () =>
      categories.filter(
        (c) =>
          c.visible !== false &&
          ((c.productCount ?? 0) > 0 || Boolean(c.showWhenEmpty))
      ),
    [categories]
  );

  const hasActiveFilters = Boolean(
    searchQuery.trim() ||
      selectedCategory !== 'all' ||
      minPrice.trim() ||
      maxPrice.trim() ||
      inStockOnly
  );

  const clearAllFilters = () => {
    setSelectedCategory('all');
    setSearchQuery('');
    setMinPrice('');
    setMaxPrice('');
    setInStockOnly(false);
    setShopPage(1);
    syncShopQueryToUrl({
      q: '',
      minPrice: '',
      maxPrice: '',
      inStock: false,
    });
  };

  const handleHomeNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNewsletterError('');
    if (!newsletterEmail.trim()) {
      setNewsletterError('Enter a valid email address.');
      return;
    }
    setNewsletterLoading(true);
    const res = await apiFetch<{
      subscribed: boolean;
      message?: string;
      welcomeCode?: string;
    }>('/newsletter', {
      method: 'POST',
      body: JSON.stringify({ email: newsletterEmail.trim() }),
    });
    setNewsletterLoading(false);
    if (!res.ok) {
      setNewsletterError(res.error ?? 'Enter a valid email address.');
      return;
    }
    setNewsletterEmail('');
    setNewsletterSuccess(res.data?.message || "You're on the list.");
    setNewsletterCode(res.data?.welcomeCode || 'WELCOME10');
  };

  const scrollToShop = () => {
    const el = document.getElementById('shop-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const renderNewArrivals =
    newArrivals ?? products.filter((p) => !isProductSoldOut(p)).slice(0, 4);
  const renderBestsellers =
    bestsellers ??
    products
      .filter((p) => !isProductSoldOut(p) && (p.featured || p.statusNote === 'Best Seller'))
      .slice(0, 4);

  return (
    <div>
      {/* 1. Hero Section */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-12 lg:pt-14 lg:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Text Left (first on mobile) */}
          <div className="lg:col-span-6 space-y-6">
            <h1 className="font-display text-[clamp(2.75rem,6vw,4.75rem)] font-bold leading-[1.03] tracking-tight text-[#D13069]">
              Pretty things for pretty lives.
            </h1>

            <p className="text-base sm:text-lg text-[#3A1626] max-w-[46ch] leading-relaxed">
              Bamsthetics.ng brings Abeokuta’s favourite girly accessories, structured bags, totes, insulated bottles, mini books, and quilted purses together in one easy checkout.
            </p>

            <div className="pt-1">
              <button
                type="button"
                onClick={scrollToShop}
                className="inline-flex items-center justify-center gap-2 px-8 py-3.5 min-h-[48px] rounded-full bg-[#D13069] hover:bg-[#9C1F4C] active:scale-[0.98] text-white font-medium text-base whitespace-nowrap transition-colors duration-150 cursor-pointer"
              >
                <span>Shop now</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Arch-framed Editorial Image Right */}
          <div className="lg:col-span-6 flex justify-center lg:justify-end">
            <div className="w-full max-w-[440px] aspect-[4/5] arch-frame overflow-hidden border border-[#F5C3D3] bg-[#F5C3D3]">
              <ProductImage
                src="/src/assets/images/hero_bamsthetics_collection_1796988961552.jpg"
                alt="Bamsthetics.ng curated collection featuring a blush pink mini tote, matte berry tumbler, linen mini book, pearl hair clips, and quilted card purse"
                titleFallback="Bamsthetics.ng Collection"
                loading="eager"
              />
            </div>
          </div>
        </div>

        {/* Mobile quick link strip beneath the hero */}
        <nav
          aria-label="Mobile quick links"
          className="lg:hidden mt-8 pt-4 border-t border-[#F5C3D3] flex items-center justify-between gap-3 text-sm font-medium text-[#3A1626]"
        >
          <a
            href="#/shop"
            onClick={(e) => {
              e.preventDefault();
              scrollToShop();
            }}
            className="text-[#D13069]"
          >
            Shop
          </a>
          <a
            href="#/about"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('#/about');
            }}
            className="hover:text-[#D13069]"
          >
            About
          </a>
          <a
            href="#/delivery"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('#/delivery');
            }}
            className="hover:text-[#D13069]"
          >
            Delivery
          </a>
          <a
            href="#/contact"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('#/contact');
            }}
            className="hover:text-[#D13069]"
          >
            Contact
          </a>
        </nav>
      </section>

      {/* 2. New arrivals */}
      {renderNewArrivals.length > 0 && (
        <section className="border-t border-[#F5C3D3] py-12 lg:py-16">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#3A1626]">
                New arrivals
              </h2>
              <a
                href="#/shop?sort=newest"
                onClick={(e) => {
                  e.preventDefault();
                  setSelectedCategory('all');
                  setShopSort('newest');
                  setShopPage(1);
                  onNavigate('#/shop?sort=newest');
                }}
                className="text-sm font-medium text-[#D13069] hover:text-[#9C1F4C] hover:underline whitespace-nowrap shrink-0"
              >
                View all →
              </a>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 lg:gap-6">
              {renderNewArrivals.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onOpenProduct={(id) => onNavigate(`#/product/${id}`)}
                  onQuickAdd={(p) =>
                    onAddToCart(p, p.variants?.[0] ?? 'Standard', 1)
                  }
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 3. Bestsellers */}
      {renderBestsellers.length > 0 && (
        <section className="border-t border-[#F5C3D3] bg-[#FFF6F9]/40 py-12 lg:py-16">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#3A1626]">
                Bestsellers
              </h2>
              <a
                href="#/shop?sort=bestsellers"
                onClick={(e) => {
                  e.preventDefault();
                  setSelectedCategory('all');
                  setShopSort('bestsellers');
                  setShopPage(1);
                  onNavigate('#/shop?sort=bestsellers');
                }}
                className="text-sm font-medium text-[#D13069] hover:text-[#9C1F4C] hover:underline whitespace-nowrap shrink-0"
              >
                View all →
              </a>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 lg:gap-6">
              {renderBestsellers.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onOpenProduct={(id) => onNavigate(`#/product/${id}`)}
                  onQuickAdd={(p) =>
                    onAddToCart(p, p.variants?.[0] ?? 'Standard', 1)
                  }
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 4. Discover something new (random 8 mix with Shuffle + sessionStorage memory) */}
      {(discoverLoading || discoverItems.length > 0) && (
        <section className="border-t border-[#F5C3D3] py-12 lg:py-16">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#3A1626]">
                  Discover something new
                </h2>
                <p className="text-sm text-[#7C5666]">
                  A fresh mix across all categories every visit.
                </p>
              </div>

              <button
                type="button"
                onClick={handleShuffle}
                disabled={shuffling || discoverLoading}
                className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[42px] rounded-full border-[1.5px] border-[#D13069] bg-transparent hover:bg-[#F5C3D3] text-[#D13069] text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-60"
              >
                <Shuffle className="w-4 h-4" aria-hidden="true" />
                <span>{shuffling ? 'Shuffling…' : 'Shuffle'}</span>
              </button>
            </div>

            {discoverLoading ? (
              <div
                aria-busy="true"
                aria-label="Loading curated mix"
                className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 lg:gap-6"
              >
                {Array.from({ length: 8 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-2xl p-3 space-y-3"
                  >
                    <div className="aspect-[4/5] w-full arch-frame skeleton-blush" />
                    <div className="h-4 w-3/4 rounded skeleton-blush" />
                    <div className="h-5 w-1/3 rounded skeleton-blush" />
                    <div className="h-10 w-full rounded-full skeleton-blush" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 lg:gap-6">
                {discoverItems.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onOpenProduct={(id) => onNavigate(`#/product/${id}`)}
                    onQuickAdd={(p) =>
                      onAddToCart(p, p.variants?.[0] ?? 'Standard', 1)
                    }
                  />
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* 5. Browse by category */}
      {visibleCategories.length > 0 && (
        <section className="border-t border-[#F5C3D3] bg-[#FFF6F9]/40 py-12 lg:py-16">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#3A1626]">
              Browse by category
            </h2>

            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 lg:gap-6">
              {visibleCategories.map((cat) => (
                <a
                  key={cat.slug}
                  href={`#/category/${cat.slug}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(`#/category/${cat.slug}`);
                  }}
                  className="group bg-[#FFF6F9] border border-[#F5C3D3] rounded-2xl p-3 flex flex-col gap-3 transition-transform duration-200 hover:-translate-y-0.5"
                >
                  <div className="aspect-[4/5] w-full arch-frame overflow-hidden bg-[#F5C3D3]">
                    <ProductImage
                      src={cat.image}
                      alt={cat.name}
                      titleFallback={cat.name}
                      loading="lazy"
                      className="transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="px-1 pb-1">
                    <h3 className="font-body text-sm sm:text-base font-medium text-[#3A1626] group-hover:text-[#D13069] transition-colors">
                      {cat.name}
                    </h3>
                    <p className="text-xs text-[#7C5666] tabular-nums">
                      {cat.productCount ?? 0}{' '}
                      {(cat.productCount ?? 0) === 1 ? 'item' : 'items'}
                    </p>
                  </div>
                </a>
              ))}

              {/* Last tile: Everything */}
              <a
                href="#/shop"
                onClick={(e) => {
                  e.preventDefault();
                  setSelectedCategory('all');
                  setShopPage(1);
                  scrollToShop();
                }}
                className="group bg-[#FFF6F9] border border-[#F5C3D3] rounded-2xl p-3 flex flex-col gap-3 transition-transform duration-200 hover:-translate-y-0.5"
              >
                <div className="aspect-[4/5] w-full arch-frame overflow-hidden bg-[#F5C3D3] flex flex-col items-center justify-center p-4 text-center">
                  <ShoppingBag
                    className="w-8 h-8 text-[#D13069] mb-2"
                    aria-hidden="true"
                  />
                  <span className="font-display text-lg font-bold text-[#9C1F4C]">
                    Everything
                  </span>
                </div>
                <div className="px-1 pb-1">
                  <h3 className="font-body text-sm sm:text-base font-medium text-[#3A1626] group-hover:text-[#D13069] transition-colors">
                    Everything
                  </h3>
                  {products.length > 0 && (
                    <p className="text-xs text-[#7C5666] tabular-nums">
                      {products.length} items
                    </p>
                  )}
                </div>
              </a>
            </div>
          </div>
        </section>
      )}

      {/* 6. The shop (full filterable catalog) */}
      <section
        id="shop-section"
        className="border-t border-[#F5C3D3] py-12 lg:py-16"
      >
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#3A1626]">
                The shop
              </h2>
              <p className="text-xs text-[#7C5666] mt-1 tabular-nums">
                {displayedShopTotal} {displayedShopTotal === 1 ? 'item' : 'items'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[200px] sm:w-64">
                <Search
                  className="w-4 h-4 text-[#7C5666] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSearchQuery(val);
                    setShopPage(1);
                    syncShopQueryToUrl({ q: val });
                  }}
                  placeholder="Search bags, tumblers, books..."
                  aria-label="Search products"
                  className="w-full pl-10 pr-4 py-2.5 min-h-[44px] rounded-xl bg-[#FFF6F9] border-[1.5px] border-[#F5C3D3] text-sm text-[#3A1626] placeholder:text-[#7C5666] focus:border-[#D13069] focus:outline-none"
                />
              </div>

              <input
                type="number"
                min={0}
                value={minPrice}
                onChange={(e) => {
                  const val = e.target.value;
                  setMinPrice(val);
                  setShopPage(1);
                  syncShopQueryToUrl({ minPrice: val });
                }}
                placeholder="Min ₦"
                aria-label="Minimum price"
                className="w-24 px-3 py-2.5 min-h-[44px] rounded-xl bg-[#FFF6F9] border-[1.5px] border-[#F5C3D3] text-sm text-[#3A1626] focus:border-[#D13069] focus:outline-none"
              />

              <input
                type="number"
                min={0}
                value={maxPrice}
                onChange={(e) => {
                  const val = e.target.value;
                  setMaxPrice(val);
                  setShopPage(1);
                  syncShopQueryToUrl({ maxPrice: val });
                }}
                placeholder="Max ₦"
                aria-label="Maximum price"
                className="w-24 px-3 py-2.5 min-h-[44px] rounded-xl bg-[#FFF6F9] border-[1.5px] border-[#F5C3D3] text-sm text-[#3A1626] focus:border-[#D13069] focus:outline-none"
              />

              <label className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl bg-[#FFF6F9] border-[1.5px] border-[#F5C3D3] text-xs font-medium text-[#3A1626] cursor-pointer">
                <input
                  type="checkbox"
                  checked={inStockOnly}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setInStockOnly(checked);
                    setShopPage(1);
                    syncShopQueryToUrl({ inStock: checked });
                  }}
                  className="accent-[#D13069]"
                />
                <span>In stock only</span>
              </label>

              <select
                value={shopSort}
                onChange={(e) => {
                  const nextSort = e.target.value as
                    | 'featured'
                    | 'newest'
                    | 'bestsellers'
                    | 'price_asc'
                    | 'price_desc';
                  setShopSort(nextSort);
                  setShopPage(1);
                  syncShopQueryToUrl({ sort: nextSort });
                }}
                aria-label="Sort shop products"
                className="px-3.5 py-2.5 min-h-[44px] rounded-xl bg-[#FFF6F9] border-[1.5px] border-[#F5C3D3] text-sm text-[#3A1626] focus:border-[#D13069] focus:outline-none"
              >
                <option value="featured">Featured</option>
                <option value="newest">Newest</option>
                <option value="bestsellers">Bestsellers</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
              </select>
            </div>
          </div>

          {/* Pill-shaped Category Chips */}
          <div
            role="tablist"
            aria-label="Product categories"
            className="flex flex-wrap items-center gap-2"
          >
            {visibleCategories.map((cat) => {
              const isActive = selectedCategory === cat.slug;
              return (
                <button
                  key={cat.slug}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => {
                    setSelectedCategory(cat.slug);
                    setShopPage(1);
                  }}
                  className={`px-4 py-2 min-h-[40px] rounded-full text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#D13069] text-white'
                      : 'bg-[#FFF6F9] border border-[#F5C3D3] text-[#3A1626] hover:border-[#D13069] hover:text-[#D13069]'
                  }`}
                >
                  {cat.name}
                </button>
              );
            })}
            <button
              type="button"
              role="tab"
              aria-selected={selectedCategory === 'all'}
              onClick={() => {
                setSelectedCategory('all');
                setShopPage(1);
              }}
              className={`px-4 py-2 min-h-[40px] rounded-full text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                selectedCategory === 'all'
                  ? 'bg-[#D13069] text-white'
                  : 'bg-[#FFF6F9] border border-[#F5C3D3] text-[#3A1626] hover:border-[#D13069] hover:text-[#D13069]'
              }`}
            >
              Everything
            </button>
          </div>

          {/* Active removable filter chips */}
          {hasActiveFilters && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {searchQuery.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setShopPage(1);
                    syncShopQueryToUrl({ q: '' });
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#FFF6F9] border border-[#F5C3D3] text-[#3A1626] hover:border-[#D13069] cursor-pointer"
                >
                  <span>Search: &ldquo;{searchQuery.trim()}&rdquo;</span>
                  <X className="w-3 h-3" />
                </button>
              )}
              {selectedCategory !== 'all' && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('all');
                    setShopPage(1);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#FFF6F9] border border-[#F5C3D3] text-[#3A1626] hover:border-[#D13069] cursor-pointer"
                >
                  <span>
                    Category:{' '}
                    {getCategoryBySlug(selectedCategory, categories)?.name || selectedCategory}
                  </span>
                  <X className="w-3 h-3" />
                </button>
              )}
              {minPrice.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    setMinPrice('');
                    setShopPage(1);
                    syncShopQueryToUrl({ minPrice: '' });
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#FFF6F9] border border-[#F5C3D3] text-[#3A1626] hover:border-[#D13069] cursor-pointer"
                >
                  <span>Min: ₦{Number(minPrice).toLocaleString('en-NG')}</span>
                  <X className="w-3 h-3" />
                </button>
              )}
              {maxPrice.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    setMaxPrice('');
                    setShopPage(1);
                    syncShopQueryToUrl({ maxPrice: '' });
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#FFF6F9] border border-[#F5C3D3] text-[#3A1626] hover:border-[#D13069] cursor-pointer"
                >
                  <span>Max: ₦{Number(maxPrice).toLocaleString('en-NG')}</span>
                  <X className="w-3 h-3" />
                </button>
              )}
              {inStockOnly && (
                <button
                  type="button"
                  onClick={() => {
                    setInStockOnly(false);
                    setShopPage(1);
                    syncShopQueryToUrl({ inStock: false });
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#FFF6F9] border border-[#F5C3D3] text-[#3A1626] hover:border-[#D13069] cursor-pointer"
                >
                  <span>In stock only</span>
                  <X className="w-3 h-3" />
                </button>
              )}
              <button
                type="button"
                onClick={clearAllFilters}
                className="text-[#D13069] font-medium hover:underline px-2 py-1 cursor-pointer"
              >
                Clear all
              </button>
            </div>
          )}

          {(catalogError || shopError) && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-[#FFF6F9] border border-[#9C1F4C]/30 text-sm text-[#9C1F4C]"
            >
              <span className="font-medium">{catalogError || shopError}</span>
              <button
                type="button"
                onClick={() => {
                  void refreshCatalog();
                  setRetryTick((t) => t + 1);
                }}
                className="px-4 py-2 min-h-[38px] rounded-full bg-[#D13069] hover:bg-[#9C1F4C] text-white text-xs font-medium cursor-pointer"
              >
                Try again
              </button>
            </div>
          )}

          {shopLoading && !shopResults ? (
            <div
              aria-busy="true"
              aria-label="Loading products"
              className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 lg:gap-6"
            >
              {Array.from({ length: 8 }).map((_, idx) => (
                <div
                  key={idx}
                  className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-2xl p-3 space-y-3"
                >
                  <div className="aspect-[4/5] w-full arch-frame skeleton-blush" />
                  <div className="h-4 w-3/4 rounded skeleton-blush" />
                  <div className="h-5 w-1/3 rounded skeleton-blush" />
                  <div className="h-10 w-full rounded-full skeleton-blush" />
                </div>
              ))}
            </div>
          ) : displayedShopProducts.length === 0 && !shopLoading ? (
            <div className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-2xl p-10 text-center space-y-4">
              <p className="font-display text-xl font-semibold text-[#3A1626]">
                {searchQuery.trim()
                  ? `No results for '${searchQuery.trim()}'. Try another word or browse the categories.`
                  : 'No matching pieces found.'}
              </p>
              <div className="flex flex-wrap justify-center gap-2 pt-1">
                {visibleCategories.map((cat) => (
                  <button
                    key={cat.slug}
                    type="button"
                    onClick={() => onNavigate(`#/category/${cat.slug}`)}
                    className="px-4 py-2 rounded-full bg-[#FCE7EE] border border-[#F5C3D3] text-xs font-medium text-[#3A1626] hover:border-[#D13069] hover:text-[#D13069] cursor-pointer"
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={clearAllFilters}
                className="inline-flex items-center px-6 py-3 min-h-[44px] rounded-full bg-[#D13069] hover:bg-[#9C1F4C] text-white text-sm font-medium cursor-pointer"
              >
                Clear filters
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 lg:gap-6">
                {displayedShopProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onOpenProduct={(id) => onNavigate(`#/product/${id}`)}
                    onQuickAdd={(p) =>
                      onAddToCart(p, p.variants?.[0] ?? 'Standard', 1)
                    }
                  />
                ))}
              </div>

              {displayedHasMore && (
                <div className="flex justify-center pt-4">
                  <button
                    type="button"
                    disabled={shopLoading}
                    onClick={() => setShopPage((p) => p + 1)}
                    className="px-7 py-3 min-h-[46px] rounded-full border-[1.5px] border-[#D13069] bg-[#FFF6F9] hover:bg-[#F5C3D3] text-[#D13069] text-sm font-medium cursor-pointer disabled:opacity-60"
                  >
                    {shopLoading ? 'Loading…' : 'Load more'}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      {/* 7. 1-Line Newsletter Signup Section */}
      <section className="border-t border-[#F5C3D3] bg-[#FFF6F9] py-10 lg:py-12">
        <div className="max-w-[760px] mx-auto px-4 sm:px-6 text-center space-y-4">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#3A1626]">
            First dibs on new arrivals
          </h2>
          {newsletterSuccess ? (
            <p className="inline-block px-5 py-3 rounded-2xl bg-[#FCE7EE] border border-[#D13069] text-sm text-[#3A1626]">
              <strong className="text-[#D13069]">{newsletterSuccess}</strong>{' '}
              {newsletterCode && (
                <span>
                  Use code <strong className="text-[#9C1F4C]">{newsletterCode}</strong> for 10% off.
                </span>
              )}
            </p>
          ) : (
            <form
              onSubmit={handleHomeNewsletterSubmit}
              className="max-w-[440px] mx-auto flex flex-col sm:flex-row gap-2"
              noValidate
            >
              <label htmlFor="home-newsletter-email" className="sr-only">
                Email address
              </label>
              <input
                id="home-newsletter-email"
                type="email"
                value={newsletterEmail}
                onChange={(e) => {
                  setNewsletterEmail(e.target.value);
                  if (newsletterError) setNewsletterError('');
                }}
                placeholder="Email address"
                className="flex-1 px-4 py-2.5 min-h-[46px] rounded-full bg-[#FFF6F9] border-[1.5px] border-[#F5C3D3] text-sm text-[#3A1626] focus:border-[#D13069] focus:outline-none"
              />
              <button
                type="submit"
                disabled={newsletterLoading}
                className="px-6 py-2.5 min-h-[46px] rounded-full bg-[#D13069] hover:bg-[#9C1F4C] text-white text-sm font-medium whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                {newsletterLoading ? 'Joining…' : 'Subscribe'}
              </button>
            </form>
          )}
          {newsletterError ? (
            <p role="alert" className="text-xs text-[#9C1F4C]">
              {newsletterError}
            </p>
          ) : (
            <p className="text-xs text-[#7C5666]">
              We email about new arrivals. Unsubscribe any time.
            </p>
          )}
        </div>
      </section>

      {/* 8. How it works & Delivery Summary */}
      <section className="border-t border-[#F5C3D3] bg-[#FFF6F9]/50 py-12 lg:py-16">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            <div className="lg:col-span-5 space-y-6">
              <div className="space-y-2">
                <h2 className="font-display text-3xl font-bold text-[#3A1626]">
                  How it works
                </h2>
                <p className="text-sm sm:text-base text-[#7C5666]">
                  Three simple steps from cart to doorstep.
                </p>
              </div>

              <ol className="space-y-5">
                <li className="border-t border-[#F5C3D3] pt-4">
                  <h3 className="font-display text-lg font-semibold text-[#9C1F4C]">
                    01. Add to cart
                  </h3>
                  <p className="text-sm text-[#7C5666] mt-1">
                    Pick your favourite bags, tumblers, mini books, or accessories without leaving the shop.
                  </p>
                </li>
                <li className="border-t border-[#F5C3D3] pt-4">
                  <h3 className="font-display text-lg font-semibold text-[#9C1F4C]">
                    02. Enter delivery details
                  </h3>
                  <p className="text-sm text-[#7C5666] mt-1">
                    Choose free Abeokuta pickup, local doorstep delivery, or nationwide dispatch.
                  </p>
                </li>
                <li className="border-t border-[#F5C3D3] pt-4">
                  <h3 className="font-display text-lg font-semibold text-[#9C1F4C]">
                    03. Pay with Flutterwave
                  </h3>
                  <p className="text-sm text-[#7C5666] mt-1">
                    Pay via card, bank transfer, or USSD with transparent fees and instant confirmation.
                  </p>
                </li>
              </ol>
            </div>

            <div className="lg:col-span-7 bg-[#FFF6F9] border border-[#F5C3D3] rounded-2xl p-6 sm:p-8 space-y-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-display text-2xl font-bold text-[#3A1626]">
                  Delivery options & fees
                </h3>
                <a
                  href="#/delivery"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('#/delivery');
                  }}
                  className="text-sm font-medium text-[#D13069] hover:text-[#9C1F4C] hover:underline"
                >
                  Full policy & returns →
                </a>
              </div>

              <div className="divide-y divide-[#F5C3D3]">
                {(shippingZones ?? []).map((zone) => (
                  <div
                    key={zone.id}
                    className="py-3.5 flex items-start justify-between gap-4"
                  >
                    <div>
                      <p className="font-medium text-sm sm:text-base text-[#3A1626]">
                        {zone.name}
                      </p>
                      <p className="text-xs sm:text-sm text-[#7C5666]">
                        {zone.area} · {zone.eta}
                      </p>
                    </div>
                    <span className="font-display text-base font-bold text-[#D13069] tabular-nums shrink-0 text-right">
                      {zone.feeLabel}
                    </span>
                  </div>
                ))}
                {shippingZones === null && (
                  <p className="py-3.5 text-sm text-[#7C5666]">Loading delivery options…</p>
                )}
                <p className="pt-3 text-xs text-[#7C5666]">
                  Delivery fees depend on the weight of your order. You see the exact fee in your cart before you pay.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. Product Detail View                                                     */
/* -------------------------------------------------------------------------- */

export const ProductDetailView: React.FC<
  SharedPageProps & { productId: string; initialOrderNumber?: string }
> = ({ productId, initialOrderNumber, onNavigate, onAddToCart }) => {
  const {
    user,
    categories,
    products,
    storeSettings,
    isInWishlist,
    toggleWishlist,
    showToast,
    uploadComplaintPhoto,
  } = useAuth();
  const product = getProductById(productId, products);
  const lowStockLimit = Number(storeSettings?.lowStockThreshold ?? 3);

  const [selectedVariant, setSelectedVariant] = useState<string>(
    product?.variants?.[0] ?? 'Standard'
  );
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>({});
  const [quantity, setQuantity] = useState(1);
  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [overrideImageUrl, setOverrideImageUrl] = useState<string | null>(null);
  const [addedFeedback, setAddedFeedback] = useState(false);

  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [revSummary, setRevSummary] = useState<{ avg: number; count: number }>({
    avg: 0,
    count: 0,
  });
  const [revOrderNumber, setRevOrderNumber] = useState(initialOrderNumber || '');
  const [revEmail, setRevEmail] = useState(user?.email || '');
  const [revAuthor, setRevAuthor] = useState(user?.fullName || '');
  const [revRating, setRevRating] = useState(5);
  const [revText, setRevText] = useState('');
  const [revPhotos, setRevPhotos] = useState<string[]>([]);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [revError, setRevError] = useState('');
  const [revSubmitted, setRevSubmitted] = useState(false);

  useEffect(() => {
    setRevOrderNumber(initialOrderNumber || '');
  }, [initialOrderNumber]);

  useEffect(() => {
    if (user) {
      setRevAuthor((prev) => prev || user.fullName);
      setRevEmail((prev) => prev || user.email);
    }
  }, [user]);

  useEffect(() => {
    setQuantity(1);
    setActiveImgIdx(0);
    setOverrideImageUrl(null);
    setRevSubmitted(false);
    setRevError('');
    if (product?.options && product.options.length > 0) {
      const initialOpts: Record<string, string> = {};
      for (const grp of product.options) {
        if (grp.values.length === 1) {
          initialOpts[grp.name] = grp.values[0];
        }
      }
      setSelectedOptions(initialOpts);
    } else {
      setSelectedOptions({});
    }
    setSelectedVariant(product?.variants?.[0] ?? 'Standard');
  }, [productId, product?.id]);

  useEffect(() => {
    let active = true;
    apiFetch<{ reviews: ReviewRecord[]; ratingAverage?: number; ratingCount?: number }>(
      `/products/${encodeURIComponent(productId)}/reviews`
    ).then((res) => {
      if (active && res.ok && res.data) {
        setReviews(res.data.reviews || []);
        setRevSummary({
          avg: Number(res.data.ratingAverage || 0),
          count: Number(res.data.ratingCount || 0),
        });
      }
    });
    return () => {
      active = false;
    };
  }, [productId]);

  useEffect(() => {
    if (!product) {
      applyPageSeo({
        title: 'Product unavailable',
        description: 'This item is no longer available in the Bamsthetics.ng shop.',
        canonicalPath: `/product/${productId}`,
        noindex: true,
      });
      return;
    }

    const cat = getCategoryBySlug(product.categorySlug, categories);
    const soldOutNow = isProductSoldOut(product);
    applyPageSeo({
      title: product.name,
      description: product.shortNote || product.description,
      canonicalPath: `/product/${product.id}`,
      ogImage: product.image || '/og-image.svg',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: product.name,
        description: product.description || product.shortNote,
        image: product.images && product.images.length > 0 ? product.images : [product.image],
        sku: product.id,
        category: cat?.name || 'Accessories',
        brand: {
          '@type': 'Brand',
          name: 'Bamsthetics.ng',
        },
        offers: {
          '@type': 'Offer',
          priceCurrency: 'NGN',
          price: product.priceNaira,
          availability: soldOutNow
            ? 'https://schema.org/OutOfStock'
            : 'https://schema.org/InStock',
          url: `${window.location.origin}/#/product/${product.id}`,
        },
        ...(Number(product.ratingCount || 0) > 0
          ? {
              aggregateRating: {
                '@type': 'AggregateRating',
                ratingValue: Number(product.ratingAverage || 5).toFixed(1),
                reviewCount: product.ratingCount,
              },
            }
          : {}),
      },
    });

    trackViewItem({
      id: product.id,
      name: product.name,
      category: cat?.name,
      priceNaira: product.priceNaira,
    });
  }, [product, productId, categories]);

  if (!product) {
    return (
      <div className="max-w-[680px] mx-auto px-4 py-20 text-center space-y-5">
        <p className="text-sm font-medium text-[#7C5666]">Item unavailable</p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#3A1626]">
          This product is no longer available
        </h1>
        <p className="text-base text-[#7C5666]">
          It may have been archived or removed from the shelf, but our current favourites are ready in the shop.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('#/shop')}
          className="inline-flex items-center gap-2 px-7 py-3 min-h-[48px] rounded-full bg-[#D13069] hover:bg-[#9C1F4C] text-white font-medium cursor-pointer"
        >
          <span>Browse the shop</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    );
  }

  const category = getCategoryBySlug(product.categorySlug, categories);
  const gallery =
    product.images && product.images.length > 0
      ? product.images
      : ([product.image, product.secondaryImage].filter(Boolean) as string[]);
  const related = products
    .filter((p) => p.categorySlug === product.categorySlug && p.id !== product.id)
    .slice(0, 4);

  const hasStructuredOptions = Boolean(product.options && product.options.length > 0);
  const missingOptionGroup = hasStructuredOptions
    ? product.options!.find((g) => !selectedOptions[g.name])
    : undefined;

  const matchedOptionVariant =
    hasStructuredOptions && !missingOptionGroup && product.optionVariants
      ? product.optionVariants.find((ov) =>
          product.options!.every((g) => ov.options[g.name] === selectedOptions[g.name])
        )
      : undefined;

  const chosenVariantLabel = hasStructuredOptions
    ? matchedOptionVariant
      ? formatOptionVariantLabel(matchedOptionVariant.options)
      : product.options!
          .map((g) => selectedOptions[g.name])
          .filter(Boolean)
          .join(' · ') || 'Standard'
    : product.variants?.includes(selectedVariant)
      ? selectedVariant
      : product.variants?.[0] ?? 'Standard';

  const activeVariantId = matchedOptionVariant?.id;
  const activeUnitPrice = resolveProductUnitPrice(
    product,
    activeVariantId || chosenVariantLabel
  );
  const overallSoldOut = isProductSoldOut(product);
  const activeStock = getProductAvailableStock(
    product,
    activeVariantId || (missingOptionGroup ? undefined : chosenVariantLabel)
  );
  const maxSelectableQty = Math.min(20, Math.max(1, activeStock));
  const variantUnavailable =
    overallSoldOut || (hasStructuredOptions && !missingOptionGroup && activeStock <= 0);

  const isStructuredValueAvailable = (groupName: string, val: string): boolean => {
    if (overallSoldOut) return false;
    if (!product.optionVariants || product.optionVariants.length === 0) return true;
    return product.optionVariants.some((ov) => {
      if (ov.options[groupName] !== val) return false;
      if (Number(ov.stock || 0) <= 0) return false;
      return Object.entries(selectedOptions).every(
        ([k, v]) => k === groupName || !v || ov.options[k] === v
      );
    });
  };

  const isLegacyVariantAvailable = (val: string): boolean => {
    if (overallSoldOut) return false;
    if (product.variantStock && typeof product.variantStock[val] === 'number') {
      return Number(product.variantStock[val]) > 0;
    }
    return true;
  };

  const handleSelectOption = (groupName: string, val: string) => {
    const next = { ...selectedOptions, [groupName]: val };
    setSelectedOptions(next);
    if (product.optionVariants && product.options) {
      const allChosen = product.options.every((g) => Boolean(next[g.name]));
      if (allChosen) {
        const match = product.optionVariants.find((ov) =>
          product.options!.every((g) => ov.options[g.name] === next[g.name])
        );
        if (match?.image) {
          setOverrideImageUrl(match.image);
        } else {
          setOverrideImageUrl(null);
        }
      }
    }
  };

  const handleUploadReviewPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || revPhotos.length >= 2) return;
    setUploadingPhoto(true);
    setRevError('');
    const up = await uploadComplaintPhoto(file);
    setUploadingPhoto(false);
    if (!up.ok || !up.url) {
      setRevError(up.error ?? 'Could not upload photo.');
      return;
    }
    setRevPhotos((prev) => [...prev, up.url!].slice(0, 2));
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setRevError('');
    const res = await apiFetch<{ review: ReviewRecord; message?: string }>(
      `/products/${encodeURIComponent(product.id)}/reviews`,
      {
        method: 'POST',
        body: JSON.stringify({
          orderNumber: revOrderNumber.trim(),
          email: revEmail.trim(),
          authorName: revAuthor.trim(),
          rating: revRating,
          text: revText.trim(),
          photos: revPhotos,
        }),
      }
    );
    if (!res.ok) {
      setRevError(res.error ?? 'Could not submit review.');
      return;
    }
    setRevText('');
    setRevPhotos([]);
    setRevSubmitted(true);
    showToast('Review submitted for studio approval');
  };

  const handleAdd = () => {
    if (overallSoldOut || missingOptionGroup || variantUnavailable) return;
    const clampedQty = Math.min(maxSelectableQty, Math.max(1, quantity));
    onAddToCart(product, chosenVariantLabel, clampedQty, activeVariantId);
    setAddedFeedback(true);
    window.setTimeout(() => setAddedFeedback(false), 1400);
  };

  const displayedImage = overrideImageUrl || gallery[activeImgIdx] || product.image;
  const displayRatingCount = revSummary.count || product.ratingCount || 0;
  const displayRatingAvg = revSummary.avg || product.ratingAverage || 0;

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-16 space-y-16">
      <nav
        aria-label="Breadcrumb"
        className="flex flex-wrap items-center gap-2 text-sm text-[#7C5666]"
      >
        <a
          href="#/"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('#/');
          }}
          className="hover:text-[#D13069] hover:underline"
        >
          Home
        </a>
        <span aria-hidden="true">›</span>
        <a
          href="#/shop"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('#/shop');
          }}
          className="hover:text-[#D13069] hover:underline"
        >
          Shop
        </a>
        <span aria-hidden="true">›</span>
        {category && (
          <>
            <a
              href={`#/category/${category.slug}`}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(`#/category/${category.slug}`);
              }}
              className="hover:text-[#D13069] hover:underline"
            >
              {category.name}
            </a>
            <span aria-hidden="true">›</span>
          </>
        )}
        <span className="text-[#3A1626] font-medium">{product.name}</span>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        <div className="lg:col-span-6 lg:sticky lg:top-24 space-y-4">
          <div className="relative aspect-[4/5] max-w-[480px] mx-auto w-full arch-frame overflow-hidden border border-[#F5C3D3] bg-[#F5C3D3]">
            <ProductImage
              src={displayedImage}
              alt={product.name}
              titleFallback={product.name}
              loading="eager"
              className={overallSoldOut ? 'opacity-60 grayscale-[20%]' : ''}
            />
            {overallSoldOut && (
              <span className="absolute top-4 left-4 px-3 py-1 rounded-full bg-[#3A1626] text-[#FFF6F9] text-xs font-medium">
                Sold out
              </span>
            )}
          </div>

          {gallery.length > 1 && (
            <div className="flex items-center justify-center gap-3">
              {gallery.map((imgUrl, idx) => (
                <button
                  key={`${product.id}-thumb-${idx}`}
                  type="button"
                  onClick={() => {
                    setOverrideImageUrl(null);
                    setActiveImgIdx(idx);
                  }}
                  aria-label={`View image ${idx + 1} of ${product.name}`}
                  className={`w-20 aspect-[4/5] rounded-xl overflow-hidden border transition-colors cursor-pointer ${
                    !overrideImageUrl && activeImgIdx === idx
                      ? 'border-[#D13069] ring-2 ring-[#D13069]'
                      : 'border-[#F5C3D3] opacity-80 hover:opacity-100'
                  }`}
                >
                  <ProductImage
                    src={imgUrl}
                    alt={`${product.name} view ${idx + 1}`}
                    titleFallback={product.name}
                    loading="lazy"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 bg-[#FFF6F9] border border-[#F5C3D3] rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#7C5666]">
              <span>{category?.name ?? 'Collection'}</span>
              <span aria-hidden="true">·</span>
              <span>{overallSoldOut ? 'Sold out' : product.statusNote}</span>
              {displayRatingCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-[#D13069] tabular-nums">
                    ★ {Number(displayRatingAvg).toFixed(1)} ({displayRatingCount})
                  </span>
                </>
              )}
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#3A1626]">
              {product.name}
            </h1>
            <div className="flex flex-wrap items-baseline gap-3 pt-1">
              <p className="font-display text-2xl sm:text-3xl font-bold text-[#D13069] tabular-nums">
                {formatNaira(activeUnitPrice)}
              </p>
              {!overallSoldOut && activeStock > 0 && activeStock <= lowStockLimit && !missingOptionGroup && (
                <span className="text-xs font-semibold text-[#9C1F4C]">
                  Only {activeStock} left
                </span>
              )}
            </div>
          </div>

          <p className="text-base text-[#3A1626] leading-relaxed">
            {product.description}
          </p>

          {product.dimensions && (
            <p className="text-sm text-[#7C5666] border-t border-b border-[#F5C3D3] py-3">
              {product.dimensions}
            </p>
          )}

          <p className="text-sm text-[#7C5666]">
            Weight: <span className="text-[#3A1626] font-medium">{formatWeight(product.weightGrams ?? DEFAULT_PRODUCT_WEIGHT_GRAMS)}</span>
            <span className="block text-xs mt-1">Shipping is priced by the total weight of your order.</span>
          </p>

          {/* Structured Multi-Group Options (10.3) */}
          {hasStructuredOptions ? (
            <div className="space-y-4">
              {product.options!.map((group) => (
                <div key={group.name} className="space-y-2">
                  <span className="block text-sm font-medium text-[#3A1626]">
                    {group.name}:{' '}
                    <span className="text-[#D13069]">
                      {selectedOptions[group.name] || `Choose ${group.name.toLowerCase()}`}
                    </span>
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {group.values.map((val) => {
                      const available = isStructuredValueAvailable(group.name, val);
                      const isSelected = selectedOptions[group.name] === val;
                      return (
                        <button
                          key={val}
                          type="button"
                          disabled={!available}
                          onClick={() => handleSelectOption(group.name, val)}
                          className={`px-4 py-2 min-h-[40px] rounded-full text-sm font-medium transition-colors ${
                            !available
                              ? 'bg-[#FCE7EE]/40 border border-[#F5C3D3] text-[#7C5666] line-through opacity-50 cursor-not-allowed'
                              : isSelected
                                ? 'bg-[#D13069] text-white cursor-pointer'
                                : 'bg-[#FCE7EE] border border-[#F5C3D3] text-[#3A1626] hover:border-[#D13069] cursor-pointer'
                          }`}
                        >
                          {val}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            product.variants &&
            product.variants.length > 0 && (
              <div className="space-y-2.5">
                <span className="block text-sm font-medium text-[#3A1626]">
                  {product.variantLabel ?? 'Option'}:{' '}
                  <span className="text-[#D13069]">
                    {product.variants.includes(selectedVariant)
                      ? selectedVariant
                      : product.variants[0]}
                  </span>
                </span>
                <div className="flex flex-wrap gap-2">
                  {product.variants.map((variant) => {
                    const available = isLegacyVariantAvailable(variant);
                    const isSelected =
                      (product.variants?.includes(selectedVariant)
                        ? selectedVariant
                        : product.variants?.[0]) === variant;
                    return (
                      <button
                        key={variant}
                        type="button"
                        disabled={!available}
                        onClick={() => setSelectedVariant(variant)}
                        className={`px-4 py-2 min-h-[40px] rounded-full text-sm font-medium transition-colors ${
                          !available
                            ? 'bg-[#FCE7EE]/40 border border-[#F5C3D3] text-[#7C5666] line-through opacity-50 cursor-not-allowed'
                            : isSelected
                              ? 'bg-[#D13069] text-white cursor-pointer'
                              : 'bg-[#FCE7EE] border border-[#F5C3D3] text-[#3A1626] hover:border-[#D13069] cursor-pointer'
                        }`}
                      >
                        {variant}
                      </button>
                    );
                  })}
                </div>
              </div>
            )
          )}

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <div className="inline-flex items-center border border-[#F5C3D3] rounded-full bg-[#FCE7EE] px-1">
              <button
                type="button"
                disabled={overallSoldOut || quantity <= 1}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="w-11 h-11 flex items-center justify-center text-[#3A1626] hover:text-[#D13069] cursor-pointer disabled:opacity-40"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="w-8 text-center text-sm font-medium tabular-nums text-[#3A1626]">
                {Math.min(quantity, maxSelectableQty)}
              </span>
              <button
                type="button"
                disabled={overallSoldOut || quantity >= maxSelectableQty}
                onClick={() => setQuantity((q) => Math.min(maxSelectableQty, q + 1))}
                aria-label="Increase quantity"
                className="w-11 h-11 flex items-center justify-center text-[#3A1626] hover:text-[#D13069] cursor-pointer disabled:opacity-40"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={overallSoldOut || Boolean(missingOptionGroup) || variantUnavailable}
              onClick={handleAdd}
              className={`flex-1 min-w-[190px] inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[48px] rounded-full font-medium text-base transition-colors ${
                overallSoldOut || variantUnavailable || missingOptionGroup
                  ? 'bg-[#F5C3D3] text-[#7C5666] cursor-not-allowed'
                  : addedFeedback
                    ? 'bg-[#9C1F4C] text-white active:scale-[0.98] cursor-pointer'
                    : 'bg-[#D13069] hover:bg-[#9C1F4C] text-white active:scale-[0.98] cursor-pointer'
              }`}
            >
              {overallSoldOut || variantUnavailable ? (
                <span>Sold out</span>
              ) : missingOptionGroup ? (
                <span>Choose a {missingOptionGroup.name.toLowerCase()}</span>
              ) : addedFeedback ? (
                <>
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>Added</span>
                </>
              ) : (
                <>
                  <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                  <span>
                    Add to cart ·{' '}
                    {formatNaira(activeUnitPrice * Math.min(quantity, maxSelectableQty))}
                  </span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => void toggleWishlist(product.id)}
              aria-pressed={isInWishlist(product.id)}
              aria-label={
                isInWishlist(product.id)
                  ? `Remove ${product.name} from wishlist`
                  : `Save ${product.name} to wishlist`
              }
              className="w-12 h-12 rounded-full border border-[#F5C3D3] bg-[#FCE7EE] hover:border-[#D13069] flex items-center justify-center text-[#3A1626] transition-colors cursor-pointer shrink-0"
            >
              <Heart
                className={`w-5 h-5 ${
                  isInWishlist(product.id)
                    ? 'fill-[#D13069] text-[#D13069]'
                    : 'text-[#3A1626]'
                }`}
                aria-hidden="true"
              />
            </button>
          </div>

          <div className="text-xs text-[#7C5666] space-y-1">
            <p>
              Dispatched from Abeokuta, Ogun State. Flutterwave card, bank transfer, and USSD accepted at checkout.
            </p>
            <p>
              Returns accepted within {storeSettings?.returnWindowDays ?? 3} days of delivery if unused.{' '}
              {storeSettings?.nonReturnableItems
                ? `${storeSettings.nonReturnableItems}`
                : ''}{' '}
              <a
                href="#/delivery"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('#/delivery');
                }}
                className="text-[#D13069] hover:underline"
              >
                Delivery & return policy
              </a>
            </p>
          </div>
        </div>
      </div>

      {/* Product Reviews (10.7) */}
      <section className="border-t border-[#F5C3D3] pt-12 space-y-6">
        <div className="space-y-1">
          <div className="flex flex-wrap items-baseline gap-3">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#3A1626]">
              Customer reviews ({reviews.length})
            </h2>
            {displayRatingCount > 0 && (
              <span className="text-sm font-semibold text-[#D13069] tabular-nums">
                ★ {Number(displayRatingAvg).toFixed(1)} average
              </span>
            )}
          </div>
          <p className="text-sm text-[#7C5666]">
            Verified reviews from customers whose orders have been delivered.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-3">
            {reviews.length === 0 ? (
              <p className="text-sm text-[#7C5666] bg-[#FFF6F9] border border-[#F5C3D3] rounded-2xl p-5">
                No published reviews for this piece yet. Be the first verified buyer to share your thoughts.
              </p>
            ) : (
              reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-2xl p-5 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="font-medium text-sm text-[#3A1626]">
                        {formatReviewerDisplayName(rev.authorName)}
                      </span>
                      <span className="text-xs text-[#7C5666] ml-2">
                        {new Date(rev.createdAt).toLocaleDateString('en-NG', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                    </div>
                    <span className="text-xs font-semibold text-[#D13069]">
                      {'★'.repeat(rev.rating)}
                      {'☆'.repeat(Math.max(0, 5 - rev.rating))}
                    </span>
                  </div>
                  {rev.text && <p className="text-sm text-[#3A1626]">{rev.text}</p>}
                  {rev.photos && rev.photos.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {rev.photos.slice(0, 2).map((src, idx) => (
                        <img
                          key={`${rev.id}-ph-${idx}`}
                          src={src}
                          alt={`Customer review photo ${idx + 1}`}
                          className="w-20 h-20 object-cover rounded-xl border border-[#F5C3D3]"
                        />
                      ))}
                    </div>
                  )}
                  {rev.reply && (
                    <p className="text-xs text-[#9C1F4C] bg-[#FCE7EE] border border-[#F5C3D3] rounded-lg p-2.5">
                      <strong>Bamsthetics.ng reply:</strong> {rev.reply}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={handleSubmitReview}
            className="lg:col-span-5 bg-[#FFF6F9] border border-[#F5C3D3] rounded-2xl p-5 space-y-3"
          >
            <h3 className="font-display text-lg font-bold text-[#3A1626]">
              Write a review
            </h3>
            <p className="text-xs text-[#7C5666]">
              Available once your order status is Delivered.
            </p>
            {revSubmitted && (
              <p className="text-xs font-medium text-[#9C1F4C] bg-[#FCE7EE] border border-[#F5C3D3] rounded-lg p-2.5">
                Thank you! Your review has been submitted and is awaiting studio approval.
              </p>
            )}
            {revError && (
              <p role="alert" className="text-xs font-medium text-[#9C1F4C]">
                {revError}
              </p>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#3A1626] mb-1">
                  Delivered order number
                </label>
                <input
                  type="text"
                  value={revOrderNumber}
                  onChange={(e) => setRevOrderNumber(e.target.value)}
                  placeholder="e.g. BAM-1024"
                  className="w-full px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm text-[#3A1626]"
                />
              </div>
              {!user && (
                <div>
                  <label className="block text-xs font-medium text-[#3A1626] mb-1">
                    Order email
                  </label>
                  <input
                    type="email"
                    value={revEmail}
                    onChange={(e) => setRevEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm text-[#3A1626]"
                  />
                </div>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3A1626] mb-1">
                Your name
              </label>
              <input
                type="text"
                value={revAuthor}
                onChange={(e) => setRevAuthor(e.target.value)}
                placeholder="e.g. Toluwani Adeyemi"
                className="w-full px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm text-[#3A1626]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3A1626] mb-1">
                Rating
              </label>
              <select
                value={revRating}
                onChange={(e) => setRevRating(Number(e.target.value))}
                className="w-full px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm text-[#3A1626]"
              >
                <option value={5}>5 stars — Love it</option>
                <option value={4}>4 stars — Very nice</option>
                <option value={3}>3 stars — Good</option>
                <option value={2}>2 stars — Fair</option>
                <option value={1}>1 star — Needs work</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3A1626] mb-1">
                Your review (up to 500 characters)
              </label>
              <textarea
                rows={3}
                maxLength={500}
                value={revText}
                onChange={(e) => setRevText(e.target.value)}
                placeholder="Share quality, colour, size, or gifting notes..."
                className="w-full px-3 py-2 rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm text-[#3A1626]"
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D13069] hover:underline cursor-pointer">
                  <ImagePlus className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {uploadingPhoto
                      ? 'Uploading…'
                      : `Add photos (${revPhotos.length}/2)`}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png"
                    disabled={uploadingPhoto || revPhotos.length >= 2}
                    onChange={handleUploadReviewPhoto}
                    className="sr-only"
                  />
                </label>
                <span className="text-[11px] text-[#7C5666]">JPG/PNG, max 5MB</span>
              </div>
              {revPhotos.length > 0 && (
                <div className="flex gap-2">
                  {revPhotos.map((src, idx) => (
                    <div key={`${src}-${idx}`} className="relative">
                      <img
                        src={src}
                        alt={`Upload ${idx + 1}`}
                        className="w-14 h-14 object-cover rounded-lg border border-[#F5C3D3]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setRevPhotos((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label="Remove uploaded photo"
                        className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#3A1626] text-white text-[10px] flex items-center justify-center cursor-pointer"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <button
              type="submit"
              className="w-full py-2.5 min-h-[42px] rounded-full bg-[#D13069] hover:bg-[#9C1F4C] text-white text-sm font-medium cursor-pointer"
            >
              Submit review
            </button>
          </form>
        </div>
      </section>

      {related.length > 0 && (
        <section className="border-t border-[#F5C3D3] pt-12 space-y-6">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#3A1626]">
              You may also like
            </h2>
            {category && (
              <a
                href={`#/category/${category.slug}`}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(`#/category/${category.slug}`);
                }}
                className="text-sm font-medium text-[#D13069] hover:text-[#9C1F4C] hover:underline"
              >
                View all {category.name} →
              </a>
            )}
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 lg:gap-6">
            {related.map((item) => (
              <ProductCard
                key={item.id}
                product={item}
                onOpenProduct={(id) => onNavigate(`#/product/${id}`)}
                onQuickAdd={(p) =>
                  onAddToCart(p, p.variants?.[0] ?? 'Standard', 1)
                }
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. Category View                                                           */
/* -------------------------------------------------------------------------- */

export const CategoryView: React.FC<
  SharedPageProps & { slug: string }
> = ({ slug, onNavigate, onAddToCart }) => {
  const { categories, products } = useAuth();
  const [resolvedCategory, setResolvedCategory] = useState<Category | null>(
    () => getCategoryBySlug(slug, categories) ?? null
  );
  const [notFound, setNotFound] = useState(false);
  const [sort, setSort] = useState<'newest' | 'bestsellers' | 'price_asc' | 'price_desc'>(
    'newest'
  );
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [serverItems, setServerItems] = useState<Product[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setPage(1);
    setNotFound(false);
    setServerItems([]);
  }, [slug]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams({
      sort,
      inStock: inStockOnly ? 'true' : 'false',
      page: String(page),
      limit: '12',
    });
    if (minPrice.trim()) params.set('minPrice', minPrice.trim());
    if (maxPrice.trim()) params.set('maxPrice', maxPrice.trim());

    apiFetch<{
      redirectToSlug?: string;
      category: Category;
      products: Product[];
      total: number;
      hasMore: boolean;
    }>(`/categories/${encodeURIComponent(slug)}/products?${params.toString()}`).then(
      (res) => {
        if (!active) return;
        setLoading(false);
        if (!res.ok || !res.data?.category) {
          if (res.status === 404) {
            setNotFound(true);
          }
          return;
        }
        if (res.data.redirectToSlug && res.data.redirectToSlug !== slug) {
          onNavigate(`#/category/${res.data.redirectToSlug}`);
          return;
        }
        setResolvedCategory(res.data.category);
        setTotalItems(res.data.total ?? res.data.products.length);
        setHasMore(Boolean(res.data.hasMore));
        setServerItems((prev) =>
          page === 1
            ? res.data!.products
            : [
                ...prev,
                ...res.data!.products.filter((np) => !prev.some((ep) => ep.id === np.id)),
              ]
        );
      }
    );
    return () => {
      active = false;
    };
  }, [slug, sort, minPrice, maxPrice, inStockOnly, page, onNavigate]);

  const category = resolvedCategory ?? getCategoryBySlug(slug, categories) ?? null;

  // Dynamic category page title & meta tags (9.5)
  useEffect(() => {
    if (!category || notFound) return;
    const prevTitle = document.title;
    const nextTitle = `${category.name} | Bamsthetics.ng`;
    document.title = nextTitle;

    const descText =
      category.description ||
      `Shop ${category.name} from Bamsthetics.ng in Abeokuta, Ogun State.`;
    const metaDesc = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    const ogTitle = document.querySelector<HTMLMetaElement>('meta[property="og:title"]');
    const ogDesc = document.querySelector<HTMLMetaElement>('meta[property="og:description"]');
    const prevDesc = metaDesc?.content;
    const prevOgTitle = ogTitle?.content;
    const prevOgDesc = ogDesc?.content;

    if (metaDesc) metaDesc.content = descText;
    if (ogTitle) ogTitle.content = nextTitle;
    if (ogDesc) ogDesc.content = descText;

    return () => {
      document.title = prevTitle;
      if (metaDesc && typeof prevDesc === 'string') metaDesc.content = prevDesc;
      if (ogTitle && typeof prevOgTitle === 'string') ogTitle.content = prevOgTitle;
      if (ogDesc && typeof prevOgDesc === 'string') ogDesc.content = prevOgDesc;
    };
  }, [category, notFound]);

  if (notFound || (!category && !loading)) {
    return <NotFoundView onNavigate={onNavigate} />;
  }

  const fallbackItems = category
    ? products.filter(
        (p) =>
          p.categorySlug === category.slug ||
          Boolean(p.categories?.includes(category.slug))
      )
    : [];
  const items = serverItems.length > 0 || !loading ? serverItems : fallbackItems;
  const displayCount = loading && serverItems.length === 0 ? fallbackItems.length : totalItems;

  const otherCategories = categories.filter(
    (c) =>
      c.visible !== false &&
      c.slug !== category?.slug &&
      ((c.productCount ?? 0) > 0 || Boolean(c.showWhenEmpty))
  );

  const hasFilters = Boolean(minPrice.trim() || maxPrice.trim() || inStockOnly);

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 space-y-10">
      <div className="space-y-5">
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-2 text-sm text-[#7C5666]"
        >
          <a
            href="#/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('#/');
            }}
            className="hover:text-[#D13069] hover:underline"
          >
            Home
          </a>
          <span aria-hidden="true">›</span>
          <a
            href="#/shop"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('#/shop');
            }}
            className="hover:text-[#D13069] hover:underline"
          >
            Shop
          </a>
          <span aria-hidden="true">›</span>
          <span className="text-[#3A1626] font-medium">{category?.name || slug}</span>
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center border-b border-[#F5C3D3] pb-8">
          <div className={category?.image ? 'lg:col-span-8 space-y-3' : 'lg:col-span-12 space-y-3'}>
            <p className="text-xs text-[#7C5666] tabular-nums">
              {displayCount} {displayCount === 1 ? 'item' : 'items'}
            </p>
            <h1 className="font-display text-3xl sm:text-5xl font-bold text-[#D13069]">
              {category?.name}
            </h1>
            {category?.description && (
              <p className="text-base text-[#7C5666] max-w-[58ch] leading-relaxed">
                {category.description}
              </p>
            )}
          </div>

          {category?.image && (
            <div className="hidden lg:flex lg:col-span-4 justify-end">
              <div className="w-48 aspect-[4/5] arch-frame overflow-hidden border border-[#F5C3D3] bg-[#F5C3D3]">
                <ProductImage
                  src={category.image}
                  alt={category.name}
                  titleFallback={category.name}
                  loading="eager"
                />
              </div>
            </div>
          )}
        </div>

        {/* Sort & Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <input
              type="number"
              min={0}
              value={minPrice}
              onChange={(e) => {
                setMinPrice(e.target.value);
                setPage(1);
              }}
              placeholder="Min ₦"
              aria-label="Minimum price"
              className="w-24 px-3 py-2 min-h-[42px] rounded-xl bg-[#FFF6F9] border-[1.5px] border-[#F5C3D3] text-sm text-[#3A1626] focus:border-[#D13069] focus:outline-none"
            />
            <input
              type="number"
              min={0}
              value={maxPrice}
              onChange={(e) => {
                setMaxPrice(e.target.value);
                setPage(1);
              }}
              placeholder="Max ₦"
              aria-label="Maximum price"
              className="w-24 px-3 py-2 min-h-[42px] rounded-xl bg-[#FFF6F9] border-[1.5px] border-[#F5C3D3] text-sm text-[#3A1626] focus:border-[#D13069] focus:outline-none"
            />
            <label className="inline-flex items-center gap-2 px-3 py-2 min-h-[42px] rounded-xl bg-[#FFF6F9] border-[1.5px] border-[#F5C3D3] text-xs font-medium text-[#3A1626] cursor-pointer">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => {
                  setInStockOnly(e.target.checked);
                  setPage(1);
                }}
                className="accent-[#D13069]"
              />
              <span>In stock only</span>
            </label>
          </div>

          <select
            value={sort}
            onChange={(e) => {
              setSort(
                e.target.value as 'newest' | 'bestsellers' | 'price_asc' | 'price_desc'
              );
              setPage(1);
            }}
            aria-label="Sort category products"
            className="px-3.5 py-2 min-h-[42px] rounded-xl bg-[#FFF6F9] border-[1.5px] border-[#F5C3D3] text-sm text-[#3A1626] focus:border-[#D13069] focus:outline-none"
          >
            <option value="newest">Newest</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="bestsellers">Bestsellers</option>
          </select>
        </div>

        {/* Active removable filter chips */}
        {hasFilters && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {minPrice.trim() && (
              <button
                type="button"
                onClick={() => {
                  setMinPrice('');
                  setPage(1);
                }}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#FFF6F9] border border-[#F5C3D3] text-[#3A1626] cursor-pointer"
              >
                <span>Min: ₦{Number(minPrice).toLocaleString('en-NG')}</span>
                <X className="w-3 h-3" />
              </button>
            )}
            {maxPrice.trim() && (
              <button
                type="button"
                onClick={() => {
                  setMaxPrice('');
                  setPage(1);
                }}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#FFF6F9] border border-[#F5C3D3] text-[#3A1626] cursor-pointer"
              >
                <span>Max: ₦{Number(maxPrice).toLocaleString('en-NG')}</span>
                <X className="w-3 h-3" />
              </button>
            )}
            {inStockOnly && (
              <button
                type="button"
                onClick={() => {
                  setInStockOnly(false);
                  setPage(1);
                }}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#FFF6F9] border border-[#F5C3D3] text-[#3A1626] cursor-pointer"
              >
                <span>In stock only</span>
                <X className="w-3 h-3" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setMinPrice('');
                setMaxPrice('');
                setInStockOnly(false);
                setPage(1);
              }}
              className="text-[#D13069] font-medium hover:underline px-2 py-1 cursor-pointer"
            >
              Clear all
            </button>
          </div>
        )}
      </div>

      {items.length === 0 && !loading ? (
        <div className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-2xl p-10 text-center space-y-4">
          <p className="font-display text-2xl font-semibold text-[#3A1626]">
            {hasFilters
              ? 'No items match those filters.'
              : 'Nothing here yet. New pieces are on their way.'}
          </p>
          <button
            type="button"
            onClick={() =>
              hasFilters
                ? (setMinPrice(''), setMaxPrice(''), setInStockOnly(false), setPage(1))
                : onNavigate('#/shop')
            }
            className="inline-flex items-center gap-2 px-6 py-3 min-h-[44px] rounded-full bg-[#D13069] hover:bg-[#9C1F4C] text-white text-sm font-medium cursor-pointer"
          >
            <span>{hasFilters ? 'Clear filters' : 'Back to shop'}</span>
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 lg:gap-6">
            {items.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onOpenProduct={(id) => onNavigate(`#/product/${id}`)}
                onQuickAdd={(p) =>
                  onAddToCart(p, p.variants?.[0] ?? 'Standard', 1)
                }
              />
            ))}
          </div>

          {hasMore && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                disabled={loading}
                onClick={() => setPage((p) => p + 1)}
                className="px-7 py-3 min-h-[46px] rounded-full border-[1.5px] border-[#D13069] bg-[#FFF6F9] hover:bg-[#F5C3D3] text-[#D13069] text-sm font-medium cursor-pointer disabled:opacity-60"
              >
                {loading ? 'Loading…' : 'Load more'}
              </button>
            </div>
          )}
        </>
      )}

      {/* Shop other categories */}
      {otherCategories.length > 0 && (
        <section className="border-t border-[#F5C3D3] pt-8 space-y-3">
          <h2 className="font-display text-xl font-bold text-[#3A1626]">
            Shop other categories
          </h2>
          <div className="flex flex-wrap gap-2">
            {otherCategories.map((cat) => (
              <button
                key={cat.slug}
                type="button"
                onClick={() => onNavigate(`#/category/${cat.slug}`)}
                className="px-4 py-2 min-h-[40px] rounded-full bg-[#FFF6F9] border border-[#F5C3D3] text-sm font-medium text-[#3A1626] hover:border-[#D13069] hover:text-[#D13069] cursor-pointer"
              >
                {cat.name}
              </button>
            ))}
            <button
              type="button"
              onClick={() => onNavigate('#/shop')}
              className="px-4 py-2 min-h-[40px] rounded-full bg-[#FCE7EE] border border-[#F5C3D3] text-sm font-medium text-[#D13069] hover:border-[#D13069] cursor-pointer"
            >
              Everything
            </button>
          </div>
        </section>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. About View                                                              */
/* -------------------------------------------------------------------------- */

export const AboutView: React.FC<{ onNavigate: (hash: string) => void }> = ({
  onNavigate,
}) => {
  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-20 space-y-14">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-6 space-y-6">
          <BrandMonogram size="md" showTagline />
          <h1 className="font-display text-4xl sm:text-5xl font-bold text-[#3A1626]">
            Soft aesthetics, curated right here in Abeokuta.
          </h1>
          <p className="text-base text-[#3A1626] leading-relaxed max-w-[58ch]">
            Bamsthetics.ng began with one simple idea: you shouldn’t have to hunt across ten Instagram pages to find cute, cohesive accessories that feel put-together. From our studio in Abeokuta, Ogun State, we curate structured mini bags, matte insulated bottles, clothbound mini books, quilted vanity purses, and hair accessories in shades that make everyday routines feel sweeter.
          </p>
          <p className="text-base text-[#7C5666] leading-relaxed max-w-[58ch]">
            Every piece is photographed honestly, checked by hand before packing, and delivered across Abeokuta, Ogun, Lagos, and all of Nigeria with instant Flutterwave confirmation.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('#/shop')}
            className="inline-flex items-center gap-2 px-7 py-3.5 min-h-[48px] rounded-full bg-[#D13069] hover:bg-[#9C1F4C] text-white font-medium cursor-pointer"
          >
            <span>Browse the shop</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="lg:col-span-6 flex justify-center">
          <div className="w-full max-w-[440px] aspect-[4/5] arch-frame overflow-hidden border border-[#F5C3D3] bg-[#F5C3D3]">
            <ProductImage
              src="/src/assets/images/product_blush_tote_1796988962196.jpg"
              alt="Signature blush mini tote bag from Bamsthetics.ng"
              titleFallback="Bamsthetics.ng Studio"
              loading="lazy"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 border-t border-[#F5C3D3] pt-12">
        <div className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-2xl p-6 space-y-2">
          <h2 className="font-display text-xl font-bold text-[#9C1F4C]">
            Curated in Abeokuta
          </h2>
          <p className="text-sm text-[#7C5666]">
            Based in Ogun State with same-day local pickup or doorstep rider dispatch across Abeokuta.
          </p>
        </div>
        <div className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-2xl p-6 space-y-2">
          <h2 className="font-display text-xl font-bold text-[#9C1F4C]">
            Gift-ready quality
          </h2>
          <p className="text-sm text-[#7C5666]">
            Hardware, stitching, zippers, and book bindings are inspected before wrapping so everything arrives ready to gift or wear.
          </p>
        </div>
        <div className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-2xl p-6 space-y-2">
          <h2 className="font-display text-xl font-bold text-[#9C1F4C]">
            Clear checkout
          </h2>
          <p className="text-sm text-[#7C5666]">
            No DM waiting queues—pick your items, see your delivery and Flutterwave fee upfront, and receive an instant receipt.
          </p>
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 5. Delivery & Returns View                                                 */
/* -------------------------------------------------------------------------- */

export const DeliveryView: React.FC<{ onNavigate: (hash: string) => void }> = ({
  onNavigate,
}) => {
  const { storeSettings } = useAuth();
  const shippingZones = useShippingZones();
  const faultReportHours = Number(storeSettings?.faultReportHours ?? 48);
  const returnWindowDays = Number(storeSettings?.returnWindowDays ?? 3);
  const refundApprovalDays = Number(storeSettings?.refundApprovalDays ?? 2);
  const nonReturnableItems =
    storeSettings?.nonReturnableItems || CONFIG.nonReturnableItems;
  const refundFeePolicy =
    storeSettings?.refundProcessingFee || CONFIG.refundProcessingFee;
  const customerPaysFee = storeSettings?.customerPaysFee ?? CONFIG.customerPaysFee;
  const feePercent = Math.round(
    Number(storeSettings?.paystackFeePercent ?? CONFIG.paystackFeePercent) * 10000
  ) / 100; // stored as a fraction (0.015) -> shown as 1.5
  const feeFlat = Number(storeSettings?.paystackFeeFlat ?? CONFIG.paystackFeeFlat);
  const feeWaivedBelow = Number(
    storeSettings?.paystackFeeFlatWaivedBelow ?? CONFIG.paystackFeeFlatWaivedBelow
  );
  const feeCap = Number(storeSettings?.paystackFeeCap ?? CONFIG.paystackFeeCap);

  return (
    <div className="max-w-[1000px] mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-20 space-y-12">
      <div className="space-y-3 border-b border-[#F5C3D3] pb-6">
        <p className="text-xs text-[#7C5666]">Abeokuta, Ogun State · Dispatch & Care</p>
        <h1 className="font-display text-4xl sm:text-5xl font-bold text-[#3A1626]">
          Delivery & Returns
        </h1>
        <p className="text-base text-[#7C5666] max-w-[60ch]">
          Orders placed before 2:00 PM WAT (Monday to Saturday) are packed and handed to riders or park dispatch the same day.
        </p>
      </div>

      <section className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-2xl p-6 sm:p-8 space-y-4">
        <h2 className="font-display text-2xl font-bold text-[#3A1626]">
          Delivery Zones & Fees
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#F5C3D3] text-xs text-[#7C5666]">
                <th className="py-3 pr-4 font-medium">Option</th>
                <th className="py-3 pr-4 font-medium">Coverage</th>
                <th className="py-3 pr-4 font-medium">Timeline</th>
                <th className="py-3 text-right font-medium">Fee</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F5C3D3] text-sm">
              {(shippingZones ?? []).map((zone) => (
                <tr key={zone.id}>
                  <td className="py-4 pr-4 font-medium text-[#3A1626]">
                    {zone.name}
                  </td>
                  <td className="py-4 pr-4 text-[#7C5666]">{zone.area}</td>
                  <td className="py-4 pr-4 text-[#7C5666]">{zone.eta}</td>
                  <td className="py-4 text-right font-display font-bold text-[#D13069] tabular-nums">
                    {zone.feeLabel}
                  </td>
                </tr>
              ))}
              {shippingZones === null && (
                <tr>
                  <td colSpan={4} className="py-4 text-[#7C5666]">Loading delivery options…</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-2xl p-6 space-y-3">
          <h2 className="font-display text-xl font-bold text-[#9C1F4C]">
            Returns, Cancellations & Refunds
          </h2>
          <p className="text-sm text-[#3A1626] leading-relaxed">
            If an item arrives damaged, faulty, or different from what you ordered, report it through our complaints page or on WhatsApp within {faultReportHours} hours of delivery with photos. Unused items in original packaging can also be returned within {returnWindowDays} days.
          </p>
          <p className="text-sm text-[#7C5666] leading-relaxed">
            <strong>Non-returnable items:</strong> {nonReturnableItems}
          </p>
          <p className="text-xs text-[#7C5666] leading-relaxed">
            <strong>Cancellations & refund timing:</strong> Orders not yet shipped or marked ready for pickup can be cancelled from your order page (or via the complaints form for guest orders). Approved refunds are initiated within {refundApprovalDays} working days.
          </p>
        </div>

        <div className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-2xl p-6 space-y-3">
          <h2 className="font-display text-xl font-bold text-[#9C1F4C]">
            Flutterwave Processing Fee & Terms
          </h2>
          <p className="text-sm text-[#3A1626] leading-relaxed">
            {customerPaysFee
              ? `Checkout runs exclusively through Flutterwave (Card, Bank Transfer, and USSD). Customers pay Flutterwave’s local processing fee (${feePercent}% + ${formatNaira(feeFlat)}, with the ${formatNaira(feeFlat)} waived on totals under ${formatNaira(feeWaivedBelow)} and total fee capped at ${formatNaira(feeCap)}), shown transparently on its own Payment processing fee line before you pay—including studio pickup orders.`
              : 'Checkout runs exclusively through Flutterwave (Card, Bank Transfer, and USSD). Processing fees are currently covered by Bamsthetics.ng.'}
          </p>
          <p className="text-xs text-[#7C5666] leading-relaxed">
            {refundFeePolicy}
          </p>
          <div className="flex flex-wrap gap-4 pt-1">
            <button
              type="button"
              onClick={() => onNavigate('#/terms')}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#D13069] hover:text-[#9C1F4C] hover:underline cursor-pointer"
            >
              <span>Terms of use</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('#/shop')}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#D13069] hover:text-[#9C1F4C] hover:underline cursor-pointer"
            >
              <span>Return to shop</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 6. Contact View                                                            */
/* -------------------------------------------------------------------------- */

export const ContactView: React.FC = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) {
      setErrorMsg('Error: Please fill in your name, email address, and message.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMsg('Error: Please enter a valid email address.');
      return;
    }
    setErrorMsg('');
    setSubmitted(true);
  };

  return (
    <div className="max-w-[1000px] mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-20 space-y-10">
      <div className="space-y-3 border-b border-[#F5C3D3] pb-6">
        <p className="text-xs text-[#7C5666]">{CONFIG.location}</p>
        <h1 className="font-display text-4xl sm:text-5xl font-bold text-[#3A1626]">
          Contact Us
        </h1>
        <p className="text-base text-[#7C5666] max-w-[58ch]">
          Questions about sizing, bulk gifting, or an order already placed? Reach us directly during studio hours.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
        <div className="md:col-span-5 space-y-4">
          <div className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-2xl p-6 space-y-4">
            <div className="flex items-start gap-3">
              <Instagram className="w-5 h-5 text-[#D13069] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-xs text-[#7C5666]">Instagram</p>
                <a
                  href={CONFIG.instagramUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-[#3A1626] hover:text-[#D13069]"
                >
                  {CONFIG.instagramHandle}
                </a>
              </div>
            </div>

            <div className="flex items-start gap-3 border-t border-[#F5C3D3] pt-4">
              <MessageCircle className="w-5 h-5 text-[#D13069] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-xs text-[#7C5666]">WhatsApp</p>
                <a
                  href={CONFIG.whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-[#3A1626] hover:text-[#D13069]"
                >
                  {CONFIG.whatsappNumber}
                </a>
              </div>
            </div>

            <div className="flex items-start gap-3 border-t border-[#F5C3D3] pt-4">
              <Mail className="w-5 h-5 text-[#D13069] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-xs text-[#7C5666]">Email</p>
                <a
                  href={`mailto:${CONFIG.contactEmail}`}
                  className="font-medium text-[#3A1626] hover:text-[#D13069]"
                >
                  {CONFIG.contactEmail}
                </a>
              </div>
            </div>

            <div className="flex items-start gap-3 border-t border-[#F5C3D3] pt-4">
              <MapPin className="w-5 h-5 text-[#D13069] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-xs text-[#7C5666]">Studio Location & Reply Hours</p>
                <p className="text-sm font-medium text-[#3A1626]">
                  Ibara / Oke-Ilewo, {CONFIG.location}
                </p>
                <p className="text-xs text-[#7C5666] mt-0.5">{CONFIG.replyHours}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="md:col-span-7 bg-[#FFF6F9] border border-[#F5C3D3] rounded-2xl p-6 sm:p-8">
          {submitted ? (
            <div className="py-8 text-center space-y-4">
              <CheckCircle2
                className="w-10 h-10 text-[#D13069] mx-auto"
                aria-hidden="true"
              />
              <h2 className="font-display text-2xl font-bold text-[#3A1626]">
                Message received
              </h2>
              <p className="text-sm text-[#7C5666] max-w-[42ch] mx-auto">
                Thank you, {name}. Our Abeokuta studio replies within business hours ({CONFIG.replyHours}).
              </p>
              <button
                type="button"
                onClick={() => {
                  setName('');
                  setEmail('');
                  setMessage('');
                  setSubmitted(false);
                }}
                className="px-6 py-3 min-h-[44px] rounded-full bg-[#D13069] hover:bg-[#9C1F4C] text-white text-sm font-medium cursor-pointer"
              >
                Send another message
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <h2 className="font-display text-2xl font-bold text-[#3A1626]">
                Send a note
              </h2>

              {errorMsg && (
                <div
                  role="alert"
                  className="flex items-start gap-2 p-3 rounded-xl bg-[#FCE7EE] border border-[#9C1F4C]/30 text-sm text-[#9C1F4C] font-medium"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="contact-name"
                  className="block text-sm font-medium text-[#3A1626] mb-1"
                >
                  Your name
                </label>
                <input
                  id="contact-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 min-h-[48px] rounded-xl bg-[#FFF6F9] border-[1.5px] border-[#F5C3D3] text-[#3A1626] focus:border-[#D13069] focus:outline-none"
                  placeholder="Toluwani Adeyemi"
                />
              </div>

              <div>
                <label
                  htmlFor="contact-email"
                  className="block text-sm font-medium text-[#3A1626] mb-1"
                >
                  Email address
                </label>
                <input
                  id="contact-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 min-h-[48px] rounded-xl bg-[#FFF6F9] border-[1.5px] border-[#F5C3D3] text-[#3A1626] focus:border-[#D13069] focus:outline-none"
                  placeholder="tolu@example.com"
                />
              </div>

              <div>
                <label
                  htmlFor="contact-msg"
                  className="block text-sm font-medium text-[#3A1626] mb-1"
                >
                  Message
                </label>
                <textarea
                  id="contact-msg"
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFF6F9] border-[1.5px] border-[#F5C3D3] text-[#3A1626] focus:border-[#D13069] focus:outline-none"
                  placeholder="Ask about an item, bulk gifting, or your order..."
                />
              </div>

              <button
                type="submit"
                className="px-7 py-3 min-h-[48px] rounded-full bg-[#D13069] hover:bg-[#9C1F4C] text-white font-medium text-sm transition-colors cursor-pointer"
              >
                Send message
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 7. Not Found (404) View                                                    */
/* -------------------------------------------------------------------------- */

export const NotFoundView: React.FC<{ onNavigate: (hash: string) => void }> = ({
  onNavigate,
}) => (
  <div className="max-w-[680px] mx-auto px-4 py-20 text-center space-y-5">
    <p className="text-sm font-medium text-[#7C5666]">404 · Page not found</p>
    <h1 className="font-display text-4xl sm:text-5xl font-bold text-[#3A1626]">
      We couldn’t find that page.
    </h1>
    <p className="text-base text-[#7C5666]">
      The item or link may have moved, but our full collection is waiting right in the shop.
    </p>
    <button
      type="button"
      onClick={() => onNavigate('#/')}
      className="inline-flex items-center gap-2 px-7 py-3 min-h-[48px] rounded-full bg-[#D13069] hover:bg-[#9C1F4C] text-white font-medium cursor-pointer"
    >
      <span>Back to the shop</span>
      <ArrowRight className="w-4 h-4" aria-hidden="true" />
    </button>
  </div>
);
