import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Heart, Menu, Search, ShoppingBag, User, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Category, Product, apiFetch, formatNaira, isProductSoldOut } from '../data/store';

export type AppRoute =
  | {
      page: 'home';
      sort?: string;
      query?: string;
      minPrice?: string;
      maxPrice?: string;
      inStock?: boolean;
      isShop?: boolean;
    }
  | { page: 'product'; productId: string; orderNumber?: string }
  | { page: 'category'; slug: string }
  | { page: 'about' }
  | { page: 'delivery' }
  | { page: 'contact' }
  | { page: 'terms' }
  | { page: 'privacy' }
  | { page: 'register' }
  | { page: 'login' }
  | { page: 'forgot-password' }
  | { page: 'reset-password'; token?: string }
  | { page: 'confirm-email'; token?: string }
  | { page: 'admin' }
  | { page: 'account' }
  | { page: 'profile' }
  | { page: 'addresses' }
  | { page: 'settings' }
  | { page: 'orders' }
  | { page: 'order-detail'; orderId: string; guestToken?: string }
  | { page: 'wishlist' }
  | { page: 'transactions' }
  | { page: 'complaints'; orderNumber?: string }
  | { page: 'not-found' };

interface HeaderProps {
  route: AppRoute;
  cartCount: number;
  cartPulseTick?: number;
  currentHash: string;
  onNavigate: (hash: string) => void;
  onOpenCart: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  route,
  cartCount,
  cartPulseTick = 0,
  currentHash,
  onNavigate,
  onOpenCart,
}) => {
  const { user, categories, wishlistIds, logout, setReturnToHash } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [shopMenuOpen, setShopMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [mobileSearchInput, setMobileSearchInput] = useState('');
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchCategories, setSearchCategories] = useState<Category[]>([]);
  const [searchProducts, setSearchProducts] = useState<Product[]>([]);
  const [scrolled, setScrolled] = useState(false);
  const [pulsing, setPulsing] = useState(false);

  const shopMenuRef = useRef<HTMLDivElement>(null);
  const accountMenuRef = useRef<HTMLDivElement>(null);
  const searchMenuRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const visibleCategories = categories.filter(
    (c) =>
      c.visible !== false &&
      ((c.productCount ?? 0) > 0 || Boolean(c.showWhenEmpty))
  );

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (cartPulseTick <= 0) return;
    setPulsing(true);
    const timer = window.setTimeout(() => setPulsing(false), 350);
    return () => window.clearTimeout(timer);
  }, [cartPulseTick]);

  useEffect(() => {
    if (searchOpen) {
      window.setTimeout(() => searchInputRef.current?.focus(), 40);
    }
  }, [searchOpen]);

  useEffect(() => {
    const q = searchInput.trim();
    if (!searchOpen || !q) {
      setSearchCategories([]);
      setSearchProducts([]);
      setSearchLoading(false);
      return;
    }
    let active = true;
    setSearchLoading(true);
    const timer = window.setTimeout(async () => {
      const res = await apiFetch<{
        categories: Category[];
        products: Product[];
      }>(`/products/search?q=${encodeURIComponent(q)}&limit=6`);
      if (!active) return;
      setSearchLoading(false);
      if (res.ok && res.data) {
        setSearchCategories(res.data.categories || []);
        setSearchProducts(res.data.products || []);
      }
    }, 180);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [searchInput, searchOpen]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (shopMenuRef.current && !shopMenuRef.current.contains(e.target as Node)) {
        setShopMenuOpen(false);
      }
      if (
        accountMenuRef.current &&
        !accountMenuRef.current.contains(e.target as Node)
      ) {
        setAccountMenuOpen(false);
      }
      if (
        searchMenuRef.current &&
        !searchMenuRef.current.contains(e.target as Node)
      ) {
        setSearchOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShopMenuOpen(false);
        setAccountMenuOpen(false);
        setSearchOpen(false);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const handleNavClick = (hash: string) => {
    setMobileMenuOpen(false);
    setShopMenuOpen(false);
    setAccountMenuOpen(false);
    setSearchOpen(false);
    onNavigate(hash);
  };

  const handleSearchSubmit = (e: React.FormEvent, value: string) => {
    e.preventDefault();
    const q = value.trim();
    setSearchOpen(false);
    setMobileMenuOpen(false);
    if (!q) {
      onNavigate('#/shop');
      return;
    }
    onNavigate(`#/shop?q=${encodeURIComponent(q)}`);
  };

  const handleLoginClick = () => {
    setMobileMenuOpen(false);
    if (
      currentHash &&
      currentHash !== '#/login' &&
      currentHash !== '#/register' &&
      currentHash !== '#/forgot-password'
    ) {
      setReturnToHash(currentHash);
    }
    onNavigate('#/login');
  };

  const handleLogoutClick = async () => {
    setAccountMenuOpen(false);
    setMobileMenuOpen(false);
    await logout();
    onNavigate('#/');
  };

  const firstName = user ? user.fullName.split(' ')[0] || user.fullName : null;

  const navLinkClass = (isActive: boolean) =>
    `text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 pb-0.5 border-b ${
      isActive
        ? 'text-[#D13069] border-[#D13069]'
        : 'text-[#3A1626] border-transparent hover:text-[#D13069] hover:border-[#F5C3D3]'
    }`;

  const accountMenuLinks = [
    { label: 'My account', hash: '#/account' },
    { label: 'Orders', hash: '#/orders' },
    { label: 'Wishlist', hash: '#/wishlist' },
    { label: 'Transactions', hash: '#/transactions' },
    { label: 'Addresses', hash: '#/addresses' },
    { label: 'Profile', hash: '#/profile' },
    { label: 'Settings', hash: '#/settings' },
    { label: 'Complaints', hash: '#/complaints' },
  ];

  const isShopActive =
    route.page === 'home' ||
    route.page === 'category' ||
    route.page === 'product';

  return (
    <header
      className={`sticky top-0 z-30 bg-[#FCE7EE]/95 backdrop-blur-sm transition-colors ${
        scrolled ? 'border-b border-[#F5C3D3]' : 'border-b border-transparent'
      }`}
    >
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 lg:gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href="#/"
          onClick={(e) => {
            e.preventDefault();
            handleNavClick('#/');
          }}
          className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#D13069] whitespace-nowrap shrink-0 hover:text-[#9C1F4C] transition-colors"
        >
          Bamsthetics.ng
        </a>

        {/* Zone 2: Desktop Navigation */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-6"
        >
          {/* Shop Dropdown */}
          <div ref={shopMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setShopMenuOpen((prev) => !prev)}
              aria-expanded={shopMenuOpen}
              aria-haspopup="menu"
              className={`inline-flex items-center gap-1 cursor-pointer ${navLinkClass(
                isShopActive
              )}`}
            >
              <span>Shop</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${
                  shopMenuOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            {shopMenuOpen && (
              <div
                role="menu"
                aria-label="Shop categories"
                className="absolute left-0 mt-3 w-56 rounded-2xl bg-[#FFF6F9] border border-[#F5C3D3] py-2 z-40"
              >
                {visibleCategories.map((cat) => (
                  <a
                    key={cat.slug}
                    href={`#/category/${cat.slug}`}
                    role="menuitem"
                    onClick={(e) => {
                      e.preventDefault();
                      handleNavClick(`#/category/${cat.slug}`);
                    }}
                    className="flex items-center justify-between px-4 py-2 text-sm text-[#3A1626] hover:bg-[#FCE7EE] hover:text-[#D13069]"
                  >
                    <span>{cat.name}</span>
                    {typeof cat.productCount === 'number' && (
                      <span className="text-xs text-[#7C5666] tabular-nums">
                        {cat.productCount}
                      </span>
                    )}
                  </a>
                ))}
                <div className="my-1 border-t border-[#F5C3D3]/70" />
                <a
                  href="#/shop"
                  role="menuitem"
                  onClick={(e) => {
                    e.preventDefault();
                    handleNavClick('#/shop');
                  }}
                  className="block px-4 py-2 text-sm font-medium text-[#D13069] hover:bg-[#FCE7EE]"
                >
                  Everything
                </a>
              </div>
            )}
          </div>

          <a
            href="#/about"
            onClick={(e) => {
              e.preventDefault();
              handleNavClick('#/about');
            }}
            className={navLinkClass(route.page === 'about')}
          >
            About
          </a>
          <a
            href="#/delivery"
            onClick={(e) => {
              e.preventDefault();
              handleNavClick('#/delivery');
            }}
            className={navLinkClass(route.page === 'delivery')}
          >
            Delivery
          </a>
          <a
            href="#/contact"
            onClick={(e) => {
              e.preventDefault();
              handleNavClick('#/contact');
            }}
            className={navLinkClass(route.page === 'contact')}
          >
            Contact
          </a>
        </nav>

        {/* Zone 3: Search, Wishlist, Login/Account Menu, Cart Button, Mobile Menu Button */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {/* Header Live Search */}
          <div ref={searchMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setSearchOpen((prev) => !prev)}
              aria-expanded={searchOpen}
              aria-label="Search store"
              className="inline-flex items-center justify-center w-10 h-10 rounded-full text-[#3A1626] hover:text-[#D13069] hover:bg-[#FFF6F9] transition-colors cursor-pointer"
            >
              <Search className="w-4 h-4" aria-hidden="true" />
            </button>

            {searchOpen && (
              <div className="fixed sm:absolute left-4 right-4 sm:left-auto sm:right-0 top-[68px] sm:top-auto sm:mt-2 sm:w-96 rounded-2xl bg-[#FFF6F9] border border-[#F5C3D3] p-3 z-50 space-y-3">
                <form
                  onSubmit={(e) => handleSearchSubmit(e, searchInput)}
                  className="flex items-center gap-2"
                >
                  <div className="relative flex-1">
                    <Search
                      className="w-4 h-4 text-[#7C5666] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      ref={searchInputRef}
                      type="search"
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      placeholder="Search bags, tumblers, books..."
                      aria-label="Search products and categories"
                      className="w-full pl-9 pr-3 py-2 min-h-[40px] rounded-xl bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm text-[#3A1626] focus:border-[#D13069] focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-4 py-2 min-h-[40px] rounded-full bg-[#D13069] hover:bg-[#9C1F4C] text-white text-xs font-medium cursor-pointer shrink-0"
                  >
                    Search
                  </button>
                </form>

                {searchInput.trim() && (
                  <div className="max-h-80 overflow-y-auto space-y-3 border-t border-[#F5C3D3] pt-2.5">
                    {searchLoading ? (
                      <p className="text-xs text-[#7C5666] px-1">Searching…</p>
                    ) : searchCategories.length === 0 && searchProducts.length === 0 ? (
                      <p className="text-xs text-[#7C5666] px-1">
                        No matches for &ldquo;{searchInput.trim()}&rdquo;. Press Enter to view shop filters.
                      </p>
                    ) : (
                      <>
                        {searchCategories.length > 0 && (
                          <div className="space-y-1">
                            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#7C5666] px-1">
                              Categories
                            </p>
                            {searchCategories.map((cat) => (
                              <button
                                key={cat.slug}
                                type="button"
                                onClick={() => handleNavClick(`#/category/${cat.slug}`)}
                                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left text-sm text-[#3A1626] hover:bg-[#FCE7EE] hover:text-[#D13069] cursor-pointer"
                              >
                                <span className="font-medium">{cat.name}</span>
                                <span className="text-xs text-[#7C5666]">
                                  {cat.productCount ?? 0} items
                                </span>
                              </button>
                            ))}
                          </div>
                        )}

                        {searchProducts.length > 0 && (
                          <div className="space-y-1">
                            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#7C5666] px-1">
                              Products
                            </p>
                            {searchProducts.map((prod) => (
                              <button
                                key={prod.id}
                                type="button"
                                onClick={() => handleNavClick(`#/product/${prod.id}`)}
                                className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-left hover:bg-[#FCE7EE] cursor-pointer"
                              >
                                <img
                                  src={prod.image}
                                  alt={prod.name}
                                  className="w-9 h-10 rounded-md object-cover border border-[#F5C3D3] shrink-0"
                                />
                                <div className="min-w-0 flex-1">
                                  <p className="text-sm font-medium text-[#3A1626] truncate">
                                    {prod.name}
                                  </p>
                                  <p className="text-xs text-[#D13069] font-semibold tabular-nums">
                                    {formatNaira(prod.priceNaira)}
                                    {isProductSoldOut(prod) ? ' · Sold out' : ''}
                                  </p>
                                </div>
                              </button>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          <a
            href="#/wishlist"
            onClick={(e) => {
              e.preventDefault();
              handleNavClick('#/wishlist');
            }}
            aria-label={`Wishlist (${wishlistIds.length} saved)`}
            className="relative inline-flex items-center justify-center gap-1.5 w-10 h-10 sm:w-auto sm:h-auto sm:px-2.5 sm:py-2 sm:min-h-[40px] rounded-full text-sm font-medium text-[#3A1626] hover:text-[#D13069] whitespace-nowrap shrink-0 transition-colors"
          >
            <Heart
              className={`w-5 h-5 sm:w-4 sm:h-4 shrink-0 ${
                wishlistIds.length > 0 ? 'fill-[#D13069] text-[#D13069]' : ''
              }`}
              aria-hidden="true"
            />
            <span className="hidden sm:inline tabular-nums text-sm">
              ({wishlistIds.length})
            </span>
            {wishlistIds.length > 0 && (
              <span
                aria-hidden="true"
                className="sm:hidden absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#D13069] text-white text-[10px] font-bold leading-[18px] text-center tabular-nums"
              >
                {wishlistIds.length > 99 ? '99+' : wishlistIds.length}
              </span>
            )}
          </a>

          {user ? (
            <div ref={accountMenuRef} className="relative hidden sm:block">
              <button
                type="button"
                onClick={() => setAccountMenuOpen((prev) => !prev)}
                aria-expanded={accountMenuOpen}
                aria-haspopup="menu"
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-full text-sm font-medium text-[#3A1626] hover:text-[#D13069] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                <User className="w-4 h-4 shrink-0 text-[#D13069]" aria-hidden="true" />
                <span>{firstName}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${
                    accountMenuOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {accountMenuOpen && (
                <div
                  role="menu"
                  aria-label="Account menu"
                  className="absolute right-0 mt-2 w-48 rounded-2xl bg-[#FFF6F9] border border-[#F5C3D3] py-2 z-40"
                >
                  {accountMenuLinks.map((item) => (
                    <a
                      key={item.hash}
                      href={item.hash}
                      role="menuitem"
                      onClick={(e) => {
                        e.preventDefault();
                        handleNavClick(item.hash);
                      }}
                      className="block px-4 py-2 text-sm text-[#3A1626] hover:bg-[#FCE7EE] hover:text-[#D13069]"
                    >
                      {item.label}
                    </a>
                  ))}
                  <div className="my-1 border-t border-[#F5C3D3]/70" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleLogoutClick}
                    className="w-full text-left px-4 py-2 text-sm font-medium text-[#9C1F4C] hover:bg-[#FCE7EE] cursor-pointer"
                  >
                    Log out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <a
              href="#/login"
              onClick={(e) => {
                e.preventDefault();
                handleLoginClick();
              }}
              className="hidden sm:inline-flex items-center px-3 py-2 min-h-[40px] rounded-full text-sm font-medium text-[#3A1626] hover:text-[#D13069] whitespace-nowrap shrink-0 transition-colors"
            >
              Log in
            </a>
          )}

          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`Open cart with ${cartCount} item${cartCount === 1 ? '' : 's'}`}
            className={`inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 min-h-[42px] rounded-full bg-[#D13069] hover:bg-[#9C1F4C] text-white text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer ${
              pulsing ? 'animate-cart-pulse' : ''
            }`}
          >
            <ShoppingBag className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden min-[400px]:inline">Cart</span>
            <span className="px-1.5 py-0.5 rounded-full bg-[#FFF6F9] text-[#D13069] text-xs font-bold tabular-nums leading-none">
              {cartCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-full border border-[#F5C3D3] bg-[#FFF6F9] text-[#3A1626] hover:text-[#D13069] transition-colors cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation panel */}
      {mobileMenuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="lg:hidden border-t border-[#F5C3D3] bg-[#FFF6F9] px-4 py-4 flex flex-col gap-1 max-h-[80vh] overflow-y-auto"
        >
          <form
            onSubmit={(e) => handleSearchSubmit(e, mobileSearchInput)}
            className="flex gap-2 pb-2"
          >
            <input
              type="search"
              value={mobileSearchInput}
              onChange={(e) => setMobileSearchInput(e.target.value)}
              placeholder="Search products..."
              aria-label="Search store"
              className="flex-1 px-3 py-2 min-h-[40px] rounded-xl bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm text-[#3A1626] focus:border-[#D13069] focus:outline-none"
            />
            <button
              type="submit"
              className="px-4 py-2 min-h-[40px] rounded-full bg-[#D13069] text-white text-xs font-medium cursor-pointer"
            >
              Go
            </button>
          </form>

          <div className="pl-1 flex flex-wrap gap-1.5 pb-2">
            {visibleCategories.map((cat) => (
              <a
                key={cat.slug}
                href={`#/category/${cat.slug}`}
                onClick={(e) => {
                  e.preventDefault();
                  handleNavClick(`#/category/${cat.slug}`);
                }}
                className="px-3 py-1.5 rounded-full border border-[#F5C3D3] bg-[#FCE7EE]/60 text-xs font-medium text-[#3A1626]"
              >
                {cat.name}
              </a>
            ))}
            <a
              href="#/shop"
              onClick={(e) => {
                e.preventDefault();
                handleNavClick('#/shop');
              }}
              className="px-3 py-1.5 rounded-full border border-[#D13069] bg-[#D13069] text-xs font-medium text-white"
            >
              Everything
            </a>
          </div>

          <a
            href="#/about"
            onClick={(e) => {
              e.preventDefault();
              handleNavClick('#/about');
            }}
            className="px-3 py-2.5 rounded-xl text-sm font-medium text-[#3A1626] hover:bg-[#FCE7EE] hover:text-[#D13069]"
          >
            About
          </a>
          <a
            href="#/delivery"
            onClick={(e) => {
              e.preventDefault();
              handleNavClick('#/delivery');
            }}
            className="px-3 py-2.5 rounded-xl text-sm font-medium text-[#3A1626] hover:bg-[#FCE7EE] hover:text-[#D13069]"
          >
            Delivery
          </a>
          <a
            href="#/contact"
            onClick={(e) => {
              e.preventDefault();
              handleNavClick('#/contact');
            }}
            className="px-3 py-2.5 rounded-xl text-sm font-medium text-[#3A1626] hover:bg-[#FCE7EE] hover:text-[#D13069]"
          >
            Contact
          </a>
          <a
            href="#/wishlist"
            onClick={(e) => {
              e.preventDefault();
              handleNavClick('#/wishlist');
            }}
            className="px-3 py-2.5 rounded-xl text-sm font-medium text-[#3A1626] hover:bg-[#FCE7EE] hover:text-[#D13069]"
          >
            Wishlist ({wishlistIds.length})
          </a>

          {user ? (
            <div className="border-t border-[#F5C3D3] mt-2 pt-2 flex flex-col gap-1">
              <span className="px-3 py-1 text-xs text-[#7C5666]">
                Signed in as {firstName}
              </span>
              {accountMenuLinks.map((item) => (
                <a
                  key={item.hash}
                  href={item.hash}
                  onClick={(e) => {
                    e.preventDefault();
                    handleNavClick(item.hash);
                  }}
                  className="px-3 py-2 rounded-xl text-sm text-[#3A1626] hover:bg-[#FCE7EE] hover:text-[#D13069]"
                >
                  {item.label}
                </a>
              ))}
              <button
                type="button"
                onClick={handleLogoutClick}
                className="text-left px-3 py-2 rounded-xl text-sm font-medium text-[#9C1F4C] hover:bg-[#FCE7EE] cursor-pointer"
              >
                Log out
              </button>
            </div>
          ) : (
            <a
              href="#/login"
              onClick={(e) => {
                e.preventDefault();
                handleLoginClick();
              }}
              className="px-3 py-2.5 rounded-xl text-sm font-medium text-[#D13069] hover:bg-[#FCE7EE]"
            >
              Log in / Register
            </a>
          )}
        </nav>
      )}
    </header>
  );
};
