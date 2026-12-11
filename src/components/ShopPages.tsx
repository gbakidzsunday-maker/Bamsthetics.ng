import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Heart,
  Instagram,
  Mail,
  MapPin,
  MessageCircle,
  Minus,
  Plus,
  Search,
  Shuffle,
  ShoppingBag,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  CONFIG,
  DELIVERY_ZONES,
  Product,
  ReviewRecord,
  apiFetch,
  formatNaira,
  getCategoryBySlug,
  getProductById,
} from '../data/store';
import { BrandMonogram, ProductImage } from './BrandMark';
import { ProductCard } from './ProductCard';

interface SharedPageProps {
  onNavigate: (hash: string) => void;
  onAddToCart: (product: Product, variant: string, quantity: number) => void;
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
  }
> = ({ onNavigate, onAddToCart, requestedSort }) => {
  const { categories, products } = useAuth();
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [shopSort, setShopSort] = useState<'featured' | 'newest' | 'price_asc' | 'price_desc'>('featured');

  const [newArrivals, setNewArrivals] = useState<Product[] | null>(null);
  const [bestsellers, setBestsellers] = useState<Product[] | null>(null);
  const [discoverItems, setDiscoverItems] = useState<Product[]>([]);
  const [discoverLoading, setDiscoverLoading] = useState<boolean>(true);
  const [shuffling, setShuffling] = useState<boolean>(false);

  useEffect(() => {
    if (requestedSort === 'newest') {
      setShopSort('newest');
    }
  }, [requestedSort]);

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
          : products.filter((p) => p.inStock !== false).slice(-4).reverse();

      const resolvedBest =
        bestRes.ok && bestRes.data?.products
          ? bestRes.data.products
          : products
              .filter((p) => p.inStock !== false && (p.featured || p.statusNote === 'Best Seller'))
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
                    Boolean(p) && p!.inStock !== false && !excludeIds.includes(p!.id)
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

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      const matchesCat =
        selectedCategory === 'all' || p.categorySlug === selectedCategory;
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.shortNote.toLowerCase().includes(q) ||
        (getCategoryBySlug(p.categorySlug, categories)?.name.toLowerCase().includes(q) ??
          false);
      return matchesCat && matchesQuery;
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
  }, [products, categories, selectedCategory, searchQuery, shopSort]);

  const visibleCategories = useMemo(
    () => categories.filter((c) => (c.productCount ?? 1) > 0),
    [categories]
  );

  const scrollToShop = () => {
    const el = document.getElementById('shop-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const renderNewArrivals =
    newArrivals ?? products.filter((p) => p.inStock !== false).slice(0, 4);
  const renderBestsellers =
    bestsellers ??
    products
      .filter((p) => p.inStock !== false && (p.featured || p.statusNote === 'Best Seller'))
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
                    <div className="aspect-[4/5] w-full arch-frame bg-[#F5C3D3]/60" />
                    <div className="h-4 w-3/4 rounded bg-[#F5C3D3]/60" />
                    <div className="h-5 w-1/3 rounded bg-[#F5C3D3]/60" />
                    <div className="h-10 w-full rounded-full bg-[#F5C3D3]/60" />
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
                  <p className="text-xs text-[#7C5666] tabular-nums">
                    {products.length} items
                  </p>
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
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#3A1626]">
              The shop
            </h2>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 sm:w-64">
                <Search
                  className="w-4 h-4 text-[#7C5666] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search bags, tumblers, books..."
                  aria-label="Search products"
                  className="w-full pl-10 pr-4 py-2.5 min-h-[48px] rounded-xl bg-[#FFF6F9] border-[1.5px] border-[#F5C3D3] text-sm text-[#3A1626] placeholder:text-[#7C5666] focus:border-[#D13069] focus:outline-none"
                />
              </div>

              <select
                value={shopSort}
                onChange={(e) =>
                  setShopSort(
                    e.target.value as 'featured' | 'newest' | 'price_asc' | 'price_desc'
                  )
                }
                aria-label="Sort shop products"
                className="px-3.5 py-2.5 min-h-[48px] rounded-xl bg-[#FFF6F9] border-[1.5px] border-[#F5C3D3] text-sm text-[#3A1626] focus:border-[#D13069] focus:outline-none"
              >
                <option value="featured">Featured</option>
                <option value="newest">Newest</option>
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
            <button
              type="button"
              role="tab"
              aria-selected={selectedCategory === 'all'}
              onClick={() => setSelectedCategory('all')}
              className={`px-4 py-2 min-h-[40px] rounded-full text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                selectedCategory === 'all'
                  ? 'bg-[#D13069] text-white'
                  : 'bg-[#FFF6F9] border border-[#F5C3D3] text-[#3A1626] hover:border-[#D13069] hover:text-[#D13069]'
              }`}
            >
              Everything
            </button>
            {visibleCategories.map((cat) => {
              const isActive = selectedCategory === cat.slug;
              return (
                <button
                  key={cat.slug}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setSelectedCategory(cat.slug)}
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
          </div>

          {filteredProducts.length === 0 ? (
            <div className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-2xl p-10 text-center space-y-3">
              <p className="font-display text-xl font-semibold text-[#3A1626]">
                No matching pieces found
              </p>
              <p className="text-sm text-[#7C5666]">
                Try clearing your search or switching back to Everything.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('all');
                  setSearchQuery('');
                }}
                className="inline-flex items-center px-6 py-3 min-h-[48px] rounded-full bg-[#D13069] hover:bg-[#9C1F4C] text-white text-sm font-medium cursor-pointer"
              >
                Show everything
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 lg:gap-6">
              {filteredProducts.map((product) => (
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

      {/* 7. How it works & Delivery Summary */}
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
                    03. Pay with Paystack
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
                {DELIVERY_ZONES.map((zone) => (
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
                    <span className="font-display text-base font-bold text-[#D13069] tabular-nums shrink-0">
                      {zone.feeNaira === 0 ? 'Free' : formatNaira(zone.feeNaira)}
                    </span>
                  </div>
                ))}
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
  SharedPageProps & { productId: string }
> = ({ productId, onNavigate, onAddToCart }) => {
  const { user, categories, products, isInWishlist, toggleWishlist, showToast } = useAuth();
  const product = getProductById(productId, products);
  const [selectedVariant, setSelectedVariant] = useState<string>(
    product?.variants?.[0] ?? 'Standard'
  );
  const [quantity, setQuantity] = useState(1);
  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [addedFeedback, setAddedFeedback] = useState(false);

  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [revAuthor, setRevAuthor] = useState(user?.fullName || '');
  const [revRating, setRevRating] = useState(5);
  const [revText, setRevText] = useState('');
  const [revError, setRevError] = useState('');
  const [revSubmitted, setRevSubmitted] = useState(false);

  useEffect(() => {
    let active = true;
    apiFetch<{ reviews: ReviewRecord[] }>(
      `/products/${encodeURIComponent(productId)}/reviews`
    ).then((res) => {
      if (active && res.ok && res.data?.reviews) {
        setReviews(res.data.reviews);
      }
    });
    return () => {
      active = false;
    };
  }, [productId]);

  if (!product) {
    return <NotFoundView onNavigate={onNavigate} />;
  }

  const category = getCategoryBySlug(product.categorySlug, categories);
  const gallery =
    product.images && product.images.length > 0
      ? product.images
      : ([product.image, product.secondaryImage].filter(Boolean) as string[]);
  const related = products
    .filter((p) => p.categorySlug === product.categorySlug && p.id !== product.id)
    .slice(0, 4);

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setRevError('');
    const res = await apiFetch<{ review: ReviewRecord }>(
      `/products/${encodeURIComponent(product.id)}/reviews`,
      {
        method: 'POST',
        body: JSON.stringify({
          authorName: revAuthor.trim(),
          rating: revRating,
          text: revText.trim(),
        }),
      }
    );
    if (!res.ok) {
      setRevError(res.error ?? 'Could not submit review.');
      return;
    }
    setRevText('');
    setRevSubmitted(true);
    showToast('Review submitted for studio approval');
  };

  const handleAdd = () => {
    const chosenVariant = product.variants?.includes(selectedVariant)
      ? selectedVariant
      : product.variants?.[0] ?? 'Standard';
    onAddToCart(product, chosenVariant, quantity);
    setAddedFeedback(true);
    window.setTimeout(() => setAddedFeedback(false), 1400);
  };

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
          Shop
        </a>
        <span aria-hidden="true">/</span>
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
            <span aria-hidden="true">/</span>
          </>
        )}
        <span className="text-[#3A1626] font-medium">{product.name}</span>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        <div className="lg:col-span-6 lg:sticky lg:top-24 space-y-4">
          <div className="aspect-[4/5] max-w-[480px] mx-auto w-full arch-frame overflow-hidden border border-[#F5C3D3] bg-[#F5C3D3]">
            <ProductImage
              src={gallery[activeImgIdx] ?? product.image}
              alt={product.name}
              titleFallback={product.name}
              loading="eager"
            />
          </div>

          {gallery.length > 1 && (
            <div className="flex items-center justify-center gap-3">
              {gallery.map((imgUrl, idx) => (
                <button
                  key={`${product.id}-thumb-${idx}`}
                  type="button"
                  onClick={() => setActiveImgIdx(idx)}
                  aria-label={`View image ${idx + 1} of ${product.name}`}
                  className={`w-20 aspect-[4/5] rounded-xl overflow-hidden border transition-colors cursor-pointer ${
                    activeImgIdx === idx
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
            <div className="flex items-center gap-2 text-xs text-[#7C5666]">
              <span>{category?.name ?? 'Collection'}</span>
              <span aria-hidden="true">·</span>
              <span>{product.statusNote}</span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#3A1626]">
              {product.name}
            </h1>
            <p className="font-display text-2xl sm:text-3xl font-bold text-[#D13069] tabular-nums pt-1">
              {formatNaira(product.priceNaira)}
            </p>
          </div>

          <p className="text-base text-[#3A1626] leading-relaxed">
            {product.description}
          </p>

          {product.dimensions && (
            <p className="text-sm text-[#7C5666] border-t border-b border-[#F5C3D3] py-3">
              {product.dimensions}
            </p>
          )}

          {product.variants && product.variants.length > 0 && (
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
                  const isSelected =
                    (product.variants?.includes(selectedVariant)
                      ? selectedVariant
                      : product.variants?.[0]) === variant;
                  return (
                    <button
                      key={variant}
                      type="button"
                      onClick={() => setSelectedVariant(variant)}
                      className={`px-4 py-2 min-h-[40px] rounded-full text-sm font-medium transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#D13069] text-white'
                          : 'bg-[#FCE7EE] border border-[#F5C3D3] text-[#3A1626] hover:border-[#D13069]'
                      }`}
                    >
                      {variant}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <div className="inline-flex items-center border border-[#F5C3D3] rounded-full bg-[#FCE7EE] px-1">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="w-11 h-11 flex items-center justify-center text-[#3A1626] hover:text-[#D13069] cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="w-8 text-center text-sm font-medium tabular-nums text-[#3A1626]">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                aria-label="Increase quantity"
                className="w-11 h-11 flex items-center justify-center text-[#3A1626] hover:text-[#D13069] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleAdd}
              className={`flex-1 min-w-[190px] inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[48px] rounded-full font-medium text-base transition-colors active:scale-[0.98] cursor-pointer ${
                addedFeedback
                  ? 'bg-[#9C1F4C] text-white'
                  : 'bg-[#D13069] hover:bg-[#9C1F4C] text-white'
              }`}
            >
              {addedFeedback ? (
                <>
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>Added</span>
                </>
              ) : (
                <>
                  <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                  <span>
                    Add to cart · {formatNaira(product.priceNaira * quantity)}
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

          <p className="text-xs text-[#7C5666]">
            Dispatched from Abeokuta, Ogun State. Paystack card, bank transfer, and USSD accepted at checkout.
          </p>
        </div>
      </div>

      {/* Product Reviews */}
      <section className="border-t border-[#F5C3D3] pt-12 space-y-6">
        <div className="space-y-1">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#3A1626]">
            Customer reviews ({reviews.length})
          </h2>
          <p className="text-sm text-[#7C5666]">
            Verified feedback reviewed by our Abeokuta studio before publishing.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-3">
            {reviews.length === 0 ? (
              <p className="text-sm text-[#7C5666] bg-[#FFF6F9] border border-[#F5C3D3] rounded-2xl p-5">
                No published reviews for this piece yet. Be the first to share your experience.
              </p>
            ) : (
              reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-2xl p-5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-sm text-[#3A1626]">
                      {rev.authorName}
                    </span>
                    <span className="text-xs font-semibold text-[#D13069]">
                      {'★'.repeat(rev.rating)}
                    </span>
                  </div>
                  <p className="text-sm text-[#3A1626]">{rev.text}</p>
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
            {revSubmitted && (
              <p className="text-xs font-medium text-[#9C1F4C] bg-[#FCE7EE] border border-[#F5C3D3] rounded-lg p-2.5">
                Thank you! Your review is awaiting approval.
              </p>
            )}
            {revError && (
              <p role="alert" className="text-xs font-medium text-[#9C1F4C]">
                {revError}
              </p>
            )}
            <div>
              <label className="block text-xs font-medium text-[#3A1626] mb-1">
                Your name
              </label>
              <input
                type="text"
                value={revAuthor}
                onChange={(e) => setRevAuthor(e.target.value)}
                placeholder="e.g. Toluwani A."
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
                Your review
              </label>
              <textarea
                rows={3}
                value={revText}
                onChange={(e) => setRevText(e.target.value)}
                placeholder="Share quality, size, or gifting notes..."
                className="w-full px-3 py-2 rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm text-[#3A1626]"
              />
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
  const category = getCategoryBySlug(slug, categories);
  const [sort, setSort] = useState<'featured' | 'newest' | 'price_asc' | 'price_desc'>(
    'featured'
  );
  const [inStockOnly, setInStockOnly] = useState(false);
  const [serverItems, setServerItems] = useState<Product[] | null>(null);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({
      sort,
      inStock: inStockOnly ? 'true' : 'false',
    });
    apiFetch<{ products: Product[] }>(
      `/categories/${encodeURIComponent(slug)}/products?${params.toString()}`
    ).then((res) => {
      if (active && res.ok && res.data?.products) {
        setServerItems(res.data.products);
      }
    });
    return () => {
      active = false;
    };
  }, [slug, sort, inStockOnly]);

  if (!category) {
    return <NotFoundView onNavigate={onNavigate} />;
  }

  const items =
    serverItems ?? products.filter((p) => p.categorySlug === category.slug);

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 space-y-10">
      <div className="space-y-4">
        <a
          href="#/"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('#/');
          }}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#7C5666] hover:text-[#D13069] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to full shop</span>
        </a>

        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#F5C3D3] pb-6">
          <div className="space-y-2">
            <p className="text-xs text-[#7C5666]">
              Category · {items.length} item{items.length === 1 ? '' : 's'}
            </p>
            <h1 className="font-display text-3xl sm:text-5xl font-bold text-[#3A1626]">
              {category.name}
            </h1>
            <p className="text-base text-[#7C5666] max-w-[58ch]">
              {category.description}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-[#3A1626] cursor-pointer">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => setInStockOnly(e.target.checked)}
                className="accent-[#D13069]"
              />
              <span>In stock only</span>
            </label>
            <select
              value={sort}
              onChange={(e) =>
                setSort(
                  e.target.value as 'featured' | 'newest' | 'price_asc' | 'price_desc'
                )
              }
              aria-label="Sort category products"
              className="px-3.5 py-2 min-h-[48px] rounded-xl bg-[#FFF6F9] border-[1.5px] border-[#F5C3D3] text-sm text-[#3A1626] focus:border-[#D13069] focus:outline-none"
            >
              <option value="featured">Featured</option>
              <option value="newest">Newest</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </div>
        </div>

        {/* Pill Category Chips */}
        <div className="flex flex-wrap gap-2 pt-1">
          {categories
            .filter((c) => (c.productCount ?? 1) > 0)
            .map((cat) => (
              <button
                key={cat.slug}
                type="button"
                onClick={() => onNavigate(`#/category/${cat.slug}`)}
                className={`px-4 py-2 min-h-[40px] rounded-full text-sm font-medium transition-colors cursor-pointer ${
                  cat.slug === category.slug
                    ? 'bg-[#D13069] text-white'
                    : 'bg-[#FFF6F9] border border-[#F5C3D3] text-[#3A1626] hover:border-[#D13069] hover:text-[#D13069]'
                }`}
              >
                {cat.name}
              </button>
            ))}
        </div>
      </div>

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
            Every piece is photographed honestly, checked by hand before packing, and delivered across Abeokuta, Ogun, Lagos, and all of Nigeria with instant Paystack confirmation.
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
            No DM waiting queues—pick your items, see your delivery and Paystack fee upfront, and receive an instant receipt.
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
              {DELIVERY_ZONES.map((zone) => (
                <tr key={zone.id}>
                  <td className="py-4 pr-4 font-medium text-[#3A1626]">
                    {zone.name}
                  </td>
                  <td className="py-4 pr-4 text-[#7C5666]">{zone.area}</td>
                  <td className="py-4 pr-4 text-[#7C5666]">{zone.eta}</td>
                  <td className="py-4 text-right font-display font-bold text-[#D13069] tabular-nums">
                    {zone.feeNaira === 0 ? 'Free' : formatNaira(zone.feeNaira)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-2xl p-6 space-y-3">
          <h2 className="font-display text-xl font-bold text-[#9C1F4C]">
            Returns & Exchanges
          </h2>
          <p className="text-sm text-[#3A1626] leading-relaxed">
            If an item arrives damaged or differs from what you ordered, send us an unboxing photo on WhatsApp or Instagram within 48 hours of delivery. We will arrange a replacement or full refund at zero extra cost.
          </p>
          <p className="text-sm text-[#7C5666] leading-relaxed">
            For hygiene reasons, hair accessories and used tumblers cannot be exchanged unless faulty on arrival.
          </p>
        </div>

        <div className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-2xl p-6 space-y-3">
          <h2 className="font-display text-xl font-bold text-[#9C1F4C]">
            Paystack Processing Fee & Terms
          </h2>
          <p className="text-sm text-[#3A1626] leading-relaxed">
            Checkout runs exclusively through Paystack (Card, Bank Transfer, and USSD). Customers pay Paystack’s local processing fee (1.5% + ₦100, with the ₦100 waived on totals under ₦2,500 and total fee capped at ₦2,000), shown transparently on its own Payment processing fee line before you pay—including studio pickup orders.
          </p>
          <p className="text-xs text-[#7C5666] leading-relaxed">
            Because Paystack collects this processing fee directly on transactions, refunds cover your item price unless Paystack also reverses the fee for an order fault on our side.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('#/shop')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#D13069] hover:text-[#9C1F4C] hover:underline pt-1 cursor-pointer"
          >
            <span>Return to shop</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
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
