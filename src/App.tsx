import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AccountOverviewPage,
  AddressesPage,
  ProfilePage,
  SettingsPage,
} from './components/AccountLayout';
import { AdminDashboard } from './components/AdminDashboard';
import {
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
  CartItem,
  Product,
  StoreSettings,
  apiFetch,
  getProductAvailableStock,
  getProductById,
} from './data/store';

const CART_STORAGE_KEY = 'bamsthetics_cart_v1';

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
  if (cleaned === '/register') return { page: 'register' };
  if (cleaned === '/login') return { page: 'login' };
  if (cleaned === '/forgot-password') return { page: 'forgot-password' };
  if (cleaned === '/reset-password') {
    return { page: 'reset-password', token: query.get('token') || undefined };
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
  const { products, toastMessage, dismissToast, showToast } = useAuth();
  const [hash, setHash] = useState<string>(getInitialHash);
  const [cart, setCart] = useState<CartItem[]>(loadInitialCart);
  const [cartOpen, setCartOpen] = useState(false);
  const [shopScrollTick, setShopScrollTick] = useState(0);
  const [cartPulseTick, setCartPulseTick] = useState(0);
  const [storeConfig, setStoreConfig] = useState<Partial<StoreSettings> | null>(null);

  const route = useMemo(() => parseHashRoute(hash), [hash]);
  const isAdminRoute = route.page === 'admin';

  useEffect(() => {
    const onHashChange = () => {
      setHash(window.location.hash || '#/');
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Load announcement & holiday banner settings
  useEffect(() => {
    apiFetch<{ settings: Partial<StoreSettings> }>('/store-config').then((res) => {
      if (res.ok && res.data?.settings) {
        setStoreConfig(res.data.settings);
      }
    });
  }, [isAdminRoute]);

  // Add robots noindex meta tag dynamically on admin routes
  useEffect(() => {
    let meta = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    if (isAdminRoute) {
      if (!meta) {
        meta = document.createElement('meta');
        meta.name = 'robots';
        document.head.appendChild(meta);
      }
      meta.content = 'noindex, nofollow';
    } else if (meta) {
      meta.remove();
    }
  }, [isAdminRoute]);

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
            quantity: Math.min(cap, updated[idx].quantity + quantity),
          };
          return updated;
        }
        return [
          ...prev,
          {
            productId: product.id,
            variant,
            variantId,
            quantity: Math.min(cap, Math.max(1, quantity)),
          },
        ];
      });
      setCartPulseTick((t) => t + 1);
    },
    [showToast]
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

  const topNotice = storeConfig?.holidayMode
    ? storeConfig.holidayMessage
    : storeConfig?.announcementBanner;

  return (
    <div className="min-h-screen flex flex-col bg-[#FCE7EE] text-[#3A1626]">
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

      <Footer onNavigate={navigate} />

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
