import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AccountOverviewPage,
  AddressesPage,
  ProfilePage,
  SettingsPage,
} from './components/AccountLayout';
import { AdminDashboard } from './components/AdminDashboard';
import {
  ConfirmEmailView,
  ForgotPasswordView,
  LoginView,
  RegisterView,
  ResetPasswordView,
} from './components/AuthPages';
import { CartDrawer } from './components/CartDrawer';
import {
  ComplaintsPage,
  OrderDetailPage,
  OrdersListPage,
  TransactionsPage,
  WishlistPage,
} from './components/CustomerRecordsPages';
import { Footer } from './components/Footer';
import { AppRoute, Header } from './components/Header';
import { CookieBanner, PrivacyView, TermsView } from './components/LegalPages';
import {
  AboutView,
  CategoryView,
  ContactView,
  DeliveryView,
  HomeView,
  NotFoundView,
  ProductDetailView,
} from './components/ShopPages';
import { Toast } from './components/Toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import {
  captureUtmParams,
  initAnalyticsIfConsented,
  trackAddToCart,
  trackPageView,
} from './data/analytics';
import { applyPageSeo } from './data/seo';
import {
  CartItem,
  Product,
  getCategoryBySlug,
  getProductAvailableStock,
  getProductById,
  resolveProductUnitPrice,
} from './data/store';

const CART_STORAGE_KEY = 'bamsthetics_cart_v1';

const PROTECTED_PAGES = new Set([
  'account',
  'profile',
  'addresses',
  'settings',
  'orders',
  'order-detail',
  'wishlist',
  'transactions',
  'complaints',
]);

function getInitialHash(): string {
  if (window.location.hash) {
    return window.location.hash;
  }
  const path = window.location.pathname;
  const search = window.location.search || '';
  if (path === '/admin' || path === '/admin/login' || path.startsWith('/admin/')) {
    return '#/admin/login';
  }
  if (
    path === '/shop' ||
    path === '/terms' ||
    path === '/privacy' ||
    path === '/delivery' ||
    path === '/about' ||
    path === '/contact' ||
    path === '/confirm-email' ||
    path.startsWith('/category/') ||
    path.startsWith('/product/')
  ) {
    return `#${path}${search}`;
  }
  return '#/';
}

function parseHashRoute(rawHash: string): AppRoute {
  const withoutHash = rawHash.replace(/^#/, '') || '/';
  const [pathPart, queryPart] = withoutHash.split('?');
  const cleaned = pathPart || '/';
  const query = new URLSearchParams(queryPart || '');

  if (cleaned === '/' || cleaned === '/shop' || cleaned === '') {
    return {
      page: 'home',
      isShop: cleaned === '/shop',
      sort: query.get('sort') || undefined,
      query: query.get('q') || undefined,
      minPrice: query.get('minPrice') || undefined,
      maxPrice: query.get('maxPrice') || undefined,
      inStock: query.get('inStock') === 'true',
    };
  }
  if (cleaned === '/about') return { page: 'about' };
  if (cleaned === '/delivery') return { page: 'delivery' };
  if (cleaned === '/contact') return { page: 'contact' };
  if (cleaned === '/terms') return { page: 'terms' };
  if (cleaned === '/privacy') return { page: 'privacy' };
  if (cleaned === '/register') return { page: 'register' };
  if (cleaned === '/login') return { page: 'login' };
  if (cleaned === '/forgot-password') return { page: 'forgot-password' };
  if (cleaned === '/reset-password') {
    return { page: 'reset-password', token: query.get('token') || undefined };
  }
  if (cleaned === '/confirm-email') {
    return { page: 'confirm-email', token: query.get('token') || undefined };
  }
  if (cleaned === '/admin' || cleaned === '/admin/login') return { page: 'admin' };
  if (cleaned === '/account') return { page: 'account' };
  if (cleaned === '/profile') return { page: 'profile' };
  if (cleaned === '/addresses') return { page: 'addresses' };
  if (cleaned === '/settings') return { page: 'settings' };
  if (cleaned === '/orders') return { page: 'orders' };
  if (cleaned.startsWith('/orders/')) {
    const orderId = cleaned.slice('/orders/'.length).trim();
    if (orderId) {
      return {
        page: 'order-detail',
        orderId,
        guestToken: query.get('token') || undefined,
      };
    }
  }
  if (cleaned === '/wishlist') return { page: 'wishlist' };
  if (cleaned === '/transactions') return { page: 'transactions' };
  if (cleaned === '/complaints') {
    return { page: 'complaints', orderNumber: query.get('order') || undefined };
  }
  if (cleaned.startsWith('/product/')) {
    const productId = cleaned.slice('/product/'.length).trim();
    if (productId) {
      return {
        page: 'product',
        productId,
        orderNumber: query.get('order') || undefined,
      };
    }
  }
  if (cleaned.startsWith('/category/')) {
    const slug = cleaned.slice('/category/'.length).trim();
    if (slug) return { page: 'category', slug };
  }
  return { page: 'not-found' };
}

function loadInitialCart(): CartItem[] {
  try {
    const saved = localStorage.getItem(CART_STORAGE_KEY);
    if (!saved) return [];
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CartItem =>
        typeof item?.productId === 'string' &&
        typeof item?.variant === 'string' &&
        typeof item?.quantity === 'number' &&
        item.quantity > 0
    );
  } catch {
    return [];
  }
}

function StorefrontShell() {
  const {
    categories,
    products,
    storeSettings,
    isOnline,
    sessionExpiredNotice,
    toastMessage,
    dismissToast,
    showToast,
    setReturnToHash,
  } = useAuth();
  const [hash, setHash] = useState<string>(getInitialHash);
  const [cart, setCart] = useState<CartItem[]>(loadInitialCart);
  const [cartOpen, setCartOpen] = useState(false);
  const [shopScrollTick, setShopScrollTick] = useState(0);
  const [cartPulseTick, setCartPulseTick] = useState(0);
  const [cookieBannerOpen, setCookieBannerOpen] = useState(false);

  const route = useMemo(() => parseHashRoute(hash), [hash]);
  const isAdminRoute = route.page === 'admin';

  useEffect(() => {
    captureUtmParams();
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      setHash(window.location.hash || '#/');
      captureUtmParams();
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Initialize GA4 & Meta Pixel strictly when cookie consent has been accepted
  useEffect(() => {
    const runInit = () => {
      initAnalyticsIfConsented({
        gaMeasurementId: storeSettings?.gaMeasurementId,
        metaPixelId: storeSettings?.metaPixelId,
      });
    };
    runInit();
    window.addEventListener('bamsthetics:consent-changed', runInit);
    return () => {
      window.removeEventListener('bamsthetics:consent-changed', runInit);
    };
  }, [storeSettings?.gaMeasurementId, storeSettings?.metaPixelId]);

  // Redirect to login when an active session expires on a protected page
  useEffect(() => {
    if (sessionExpiredNotice && PROTECTED_PAGES.has(route.page)) {
      setReturnToHash(hash);
      window.location.hash = '#/login';
    }
  }, [sessionExpiredNotice, route.page, hash, setReturnToHash]);

  // Dynamic page titles, meta descriptions, canonical links, OG tags & noindex rules
  useEffect(() => {
    if (route.page === 'product') {
      // Handled directly inside ProductDetailView with Product JSON-LD
      return;
    }

    let title = 'Bamsthetics.ng — Pretty Things for Pretty Lives';
    let description =
      'Curated cute bags, insulated tumblers, mini books, vanity purses, and accessories from Abeokuta, Ogun State.';
    let canonicalPath = '/';
    let noindex = false;
    let ogImage = '/og-image.svg';

    if (route.page === 'home') {
      if (route.isShop) {
        title = 'Shop All Aesthetics';
        description =
          'Browse bags, totes, insulated bottles, mini books, purses, and hair accessories from Bamsthetics.ng.';
        canonicalPath = '/shop';
      }
    } else if (route.page === 'category') {
      const cat = getCategoryBySlug(route.slug, categories);
      title = cat?.name || route.slug;
      description =
        cat?.description ||
        `Shop ${cat?.name || route.slug} at Bamsthetics.ng — Abeokuta, Ogun State.`;
      canonicalPath = `/category/${route.slug}`;
      if (cat?.image) ogImage = cat.image;
    } else if (route.page === 'about') {
      title = 'About Us';
      description =
        'Meet Bamsthetics.ng, your Abeokuta-based boutique for cohesive, gift-ready aesthetic accessories.';
      canonicalPath = '/about';
    } else if (route.page === 'delivery') {
      title = 'Delivery & Returns';
      description =
        'Abeokuta pickup, Ogun & Lagos rider dispatch, interstate delivery fees, returns, and Flutterwave processing fees.';
      canonicalPath = '/delivery';
    } else if (route.page === 'contact') {
      title = 'Contact Us';
      description =
        'Reach Bamsthetics.ng in Abeokuta on Instagram, WhatsApp, or email for sizing, gifting, and order help.';
      canonicalPath = '/contact';
    } else if (route.page === 'terms') {
      title = 'Terms of Use';
      description =
        'Terms covering ordering, Flutterwave processing fees, delivery, cancellations, returns, and complaints at Bamsthetics.ng.';
      canonicalPath = '/terms';
    } else if (route.page === 'privacy') {
      title = 'Privacy Policy';
      description =
        'How Bamsthetics.ng collects, uses, and protects your personal details under the Nigeria Data Protection Act 2023.';
      canonicalPath = '/privacy';
    } else if (route.page === 'not-found') {
      title = 'Page Not Found';
      canonicalPath = '/';
      noindex = true;
    } else {
      noindex = true;
      canonicalPath = `/${route.page}`;
      const labelMap: Record<string, string> = {
        admin: 'Store Admin',
        account: 'My Account',
        profile: 'Profile',
        addresses: 'Delivery Addresses',
        settings: 'Account Settings',
        orders: 'My Orders',
        'order-detail': `Order #${'orderId' in route ? route.orderId : ''}`,
        wishlist: 'Saved Wishlist',
        transactions: 'Transactions',
        complaints: 'Help & Complaints',
        login: 'Log In',
        register: 'Create Account',
        'forgot-password': 'Forgot Password',
        'reset-password': 'Reset Password',
        'confirm-email': 'Confirm Email',
      };
      title = labelMap[route.page] || 'Bamsthetics.ng';
    }

    applyPageSeo({
      title,
      description,
      canonicalPath,
      ogImage,
      noindex,
    });

    if (!noindex) {
      trackPageView(canonicalPath, title);
    }
  }, [route, categories]);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    const basePath = hash.split('?')[0];
    if (basePath === '#/shop') {
      window.setTimeout(() => {
        document
          .getElementById('shop-section')
          ?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [hash, shopScrollTick]);

  const navigate = useCallback((nextHash: string) => {
    if (window.location.hash === nextHash) {
      if (nextHash.split('?')[0] === '#/shop') {
        setShopScrollTick((t) => t + 1);
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return;
    }
    window.location.hash = nextHash;
  }, []);

  const handleAddToCart = useCallback(
    (product: Product, variant: string, quantity: number, variantId?: string) => {
      const available = getProductAvailableStock(product, variantId || variant);
      if (available <= 0) {
        showToast('Sorry, this item is sold out.');
        return;
      }
      const cap = Math.min(20, available);
      const addedQty = Math.min(cap, Math.max(1, quantity));
      const unitPrice = resolveProductUnitPrice(product, variantId || variant);
      const cat = getCategoryBySlug(product.categorySlug, categories);

      setCart((prev) => {
        const idx = prev.findIndex(
          (item) =>
            item.productId === product.id &&
            (variantId
              ? item.variantId === variantId
              : !item.variantId && item.variant === variant)
        );
        if (idx >= 0) {
          const updated = [...prev];
          updated[idx] = {
            ...updated[idx],
            quantity: Math.min(cap, updated[idx].quantity + addedQty),
          };
          return updated;
        }
        return [
          ...prev,
          {
            productId: product.id,
            variant,
            variantId,
            quantity: addedQty,
          },
        ];
      });
      setCartPulseTick((t) => t + 1);
      trackAddToCart({
        id: product.id,
        name: product.name,
        category: cat?.name,
        variant,
        priceNaira: unitPrice,
        quantity: addedQty,
      });
    },
    [showToast, categories]
  );

  const handleBuyAgain = useCallback(
    (items: Array<{ product: Product; variant: string; quantity: number }>) => {
      items.forEach(({ product, variant, quantity }) => {
        handleAddToCart(product, variant, quantity);
      });
      setCartOpen(true);
    },
    [handleAddToCart]
  );

  const handleUpdateQty = useCallback(
    (productId: string, variant: string, delta: number, variantId?: string) => {
      const prod = getProductById(productId, products);
      const maxCap = prod
        ? Math.min(20, Math.max(0, getProductAvailableStock(prod, variantId || variant)))
        : 20;

      setCart((prev) =>
        prev
          .map((item) => {
            const matches =
              item.productId === productId &&
              (variantId
                ? item.variantId === variantId
                : !item.variantId && item.variant === variant);
            if (matches) {
              const nextQty = delta > 0 ? Math.min(maxCap, item.quantity + delta) : item.quantity + delta;
              return { ...item, quantity: nextQty };
            }
            return item;
          })
          .filter((item) => item.quantity > 0)
      );
    },
    [products]
  );

  const handleRemoveItem = useCallback(
    (productId: string, variant: string, variantId?: string) => {
      setCart((prev) =>
        prev.filter(
          (item) =>
            !(
              item.productId === productId &&
              (variantId
                ? item.variantId === variantId
                : !item.variantId && item.variant === variant)
            )
        )
      );
    },
    []
  );

  const handleClearCart = useCallback(() => {
    setCart([]);
  }, []);

  const totalCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  if (isAdminRoute) {
    return (
      <>
        <AdminDashboard onNavigate={navigate} />
        <Toast message={toastMessage} onDismiss={dismissToast} />
      </>
    );
  }

  const topNotice = storeSettings?.holidayMode
    ? storeSettings.holidayMessage
    : storeSettings?.announcementBanner;

  return (
    <div className="min-h-screen flex flex-col bg-[#FCE7EE] text-[#3A1626]">
      {!isOnline && (
        <div
          role="status"
          className="bg-[#3A1626] text-[#FFF6F9] text-xs font-medium text-center px-4 py-2"
        >
          You’re offline. Your cart is saved.
        </div>
      )}

      {topNotice && (
        <div className="bg-[#9C1F4C] text-[#FFF6F9] text-xs font-medium text-center px-4 py-2">
          {topNotice}
        </div>
      )}

      <Header
        route={route}
        cartCount={totalCount}
        cartPulseTick={cartPulseTick}
        currentHash={hash}
        onNavigate={navigate}
        onOpenCart={() => setCartOpen(true)}
      />

      <main className="flex-1">
        {route.page === 'home' && (
          <HomeView
            onNavigate={navigate}
            onAddToCart={handleAddToCart}
            scrollToShopSignal={shopScrollTick}
            requestedSort={route.sort}
            initialQuery={route.query}
            initialMinPrice={route.minPrice}
            initialMaxPrice={route.maxPrice}
            initialInStock={route.inStock}
            isShop={route.isShop}
          />
        )}
        {route.page === 'product' && (
          <ProductDetailView
            productId={route.productId}
            initialOrderNumber={route.orderNumber}
            onNavigate={navigate}
            onAddToCart={handleAddToCart}
          />
        )}
        {route.page === 'category' && (
          <CategoryView
            slug={route.slug}
            onNavigate={navigate}
            onAddToCart={handleAddToCart}
          />
        )}
        {route.page === 'about' && <AboutView onNavigate={navigate} />}
        {route.page === 'delivery' && <DeliveryView onNavigate={navigate} />}
        {route.page === 'contact' && <ContactView />}
        {route.page === 'terms' && <TermsView onNavigate={navigate} />}
        {route.page === 'privacy' && <PrivacyView onNavigate={navigate} />}

        {route.page === 'register' && <RegisterView onNavigate={navigate} />}
        {route.page === 'login' && <LoginView onNavigate={navigate} />}
        {route.page === 'forgot-password' && (
          <ForgotPasswordView onNavigate={navigate} />
        )}
        {route.page === 'reset-password' && (
          <ResetPasswordView
            initialToken={route.token}
            onNavigate={navigate}
          />
        )}
        {route.page === 'confirm-email' && (
          <ConfirmEmailView
            initialToken={route.token}
            onNavigate={navigate}
          />
        )}

        {route.page === 'account' && (
          <AccountOverviewPage onNavigate={navigate} />
        )}
        {route.page === 'profile' && <ProfilePage onNavigate={navigate} />}
        {route.page === 'addresses' && <AddressesPage onNavigate={navigate} />}
        {route.page === 'settings' && <SettingsPage onNavigate={navigate} />}

        {route.page === 'orders' && <OrdersListPage onNavigate={navigate} />}
        {route.page === 'order-detail' && (
          <OrderDetailPage
            orderId={route.orderId}
            guestToken={route.guestToken}
            onNavigate={navigate}
            onBuyAgain={handleBuyAgain}
          />
        )}
        {route.page === 'wishlist' && (
          <WishlistPage onNavigate={navigate} onAddToCart={handleAddToCart} />
        )}
        {route.page === 'transactions' && (
          <TransactionsPage onNavigate={navigate} />
        )}
        {route.page === 'complaints' && (
          <ComplaintsPage
            preselectedOrder={route.orderNumber}
            onNavigate={navigate}
          />
        )}

        {route.page === 'not-found' && <NotFoundView onNavigate={navigate} />}
      </main>

      <Footer
        onNavigate={navigate}
        onOpenCookieSettings={() => setCookieBannerOpen(true)}
      />

      <CartDrawer
        isOpen={cartOpen}
        cart={cart}
        currentHash={hash}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onClearCart={handleClearCart}
        onNavigate={navigate}
      />

      <CookieBanner
        forceOpen={cookieBannerOpen}
        onCloseForceOpen={() => setCookieBannerOpen(false)}
        onNavigate={navigate}
      />

      <Toast message={toastMessage} onDismiss={dismissToast} />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <StorefrontShell />
    </AuthProvider>
  );
}
