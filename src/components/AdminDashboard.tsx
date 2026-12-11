import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CreditCard,
  ExternalLink,
  Eye,
  EyeOff,
  FolderPlus,
  LayoutDashboard,
  Lock,
  LogOut,
  Mail,
  MessageSquare,
  Package,
  Search,
  Settings,
  ShoppingBag,
  Star,
  Tag,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Category, apiFetch } from '../data/store';
import { BrandMonogram } from './BrandMark';
import {
  AdminActivityModule,
  AdminComplaintsModule,
  AdminCustomersModule,
  AdminDiscountsModule,
  AdminNewsletterModule,
  AdminOrdersModule,
  AdminOverviewModule,
  AdminProductsModule,
  AdminReviewsModule,
  AdminRole,
  AdminSettingsModule,
  AdminStaffModule,
  AdminTransactionsModule,
  ConfirmModal,
  ConfirmState,
} from './AdminModules';

interface AdminActorInfo {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
}

interface AdminStatusResponse {
  authenticated: boolean;
  actor?: AdminActorInfo | null;
  needsSetup: boolean;
  usingEnvPasscode: boolean;
}

type AdminTab =
  | 'overview'
  | 'orders'
  | 'products'
  | 'categories'
  | 'transactions'
  | 'complaints'
  | 'customers'
  | 'discounts'
  | 'reviews'
  | 'newsletter'
  | 'settings'
  | 'staff'
  | 'activity';

interface NavModuleItem {
  id: AdminTab;
  label: string;
  icon: React.FC<{ className?: string }>;
  ownerOnly?: boolean;
}

const ADMIN_MODULES: NavModuleItem[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'orders', label: 'Orders', icon: Package },
  { id: 'products', label: 'Products', icon: ShoppingBag },
  { id: 'categories', label: 'Categories', icon: FolderPlus },
  { id: 'transactions', label: 'Transactions', icon: CreditCard },
  { id: 'complaints', label: 'Complaints', icon: MessageSquare },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'discounts', label: 'Discounts', icon: Tag, ownerOnly: true },
  { id: 'reviews', label: 'Reviews', icon: Star },
  { id: 'newsletter', label: 'Newsletter', icon: Mail },
  { id: 'settings', label: 'Settings', icon: Settings, ownerOnly: true },
  { id: 'staff', label: 'Staff', icon: UserCheck, ownerOnly: true },
  { id: 'activity', label: 'Activity log', icon: Activity },
];

export const AdminDashboard: React.FC<{
  onNavigate: (hash: string) => void;
}> = ({ onNavigate }) => {
  const { products, refreshCatalog, showToast } = useAuth();

  const [loadingAuth, setLoadingAuth] = useState(true);
  const [authStatus, setAuthStatus] = useState<AdminStatusResponse>({
    authenticated: false,
    actor: null,
    needsSetup: false,
    usingEnvPasscode: false,
  });

  // Setup / Login form state
  const [ownerName, setOwnerName] = useState('Studio Owner');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Two-step challenge state
  const [twoStepChallenge, setTwoStepChallenge] = useState<{
    challengeToken: string;
    previewCode?: string;
  } | null>(null);
  const [twoStepCode, setTwoStepCode] = useState('');

  // Active workspace module + global top search
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [globalSearch, setGlobalSearch] = useState('');
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);

  // Categories module state
  const [adminCategories, setAdminCategories] = useState<Category[]>([]);
  const [newCatName, setNewCatName] = useState('');
  const [newCatSlug, setNewCatSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [newCatDesc, setNewCatDesc] = useState('');
  const [newCatImage, setNewCatImage] = useState('');
  const [newCatVisible, setNewCatVisible] = useState(true);
  const [newCatShowWhenEmpty, setNewCatShowWhenEmpty] = useState(false);
  const [catEdits, setCatEdits] = useState<
    Record<
      string,
      {
        name: string;
        slug: string;
        description: string;
        image: string;
        sortOrder: number;
        visible: boolean;
        showWhenEmpty: boolean;
      }
    >
  >({});
  const [assignCatId, setAssignCatId] = useState('');
  const [assignMode, setAssignMode] = useState<'move' | 'add'>('move');
  const [assignProductIds, setAssignProductIds] = useState<string[]>([]);
  const [catError, setCatError] = useState('');

  const loadAdminAuth = useCallback(async () => {
    setLoadingAuth(true);
    const res = await apiFetch<AdminStatusResponse>('/admin/auth-status');
    if (res.ok && res.data) {
      setAuthStatus(res.data);
    }
    setLoadingAuth(false);
  }, []);

  const loadAdminCategories = useCallback(async () => {
    const res = await apiFetch<{ categories: Category[] }>('/admin/categories');
    if (res.ok && res.data?.categories) {
      setAdminCategories(res.data.categories);
      const edits: Record<
        string,
        {
          name: string;
          slug: string;
          description: string;
          image: string;
          sortOrder: number;
          visible: boolean;
          showWhenEmpty: boolean;
        }
      > = {};
      for (const c of res.data.categories) {
        const key = c.id || c.slug;
        edits[key] = {
          name: c.name,
          slug: c.slug,
          description: c.description,
          image: c.image || '',
          sortOrder: c.sortOrder ?? 1,
          visible: c.visible !== false,
          showWhenEmpty: Boolean(c.showWhenEmpty),
        };
      }
      setCatEdits(edits);
      if (!assignCatId && res.data.categories.length > 0) {
        setAssignCatId(res.data.categories[0].id || res.data.categories[0].slug);
      }
    }
  }, [assignCatId]);

  useEffect(() => {
    void loadAdminAuth();
  }, [loadAdminAuth]);

  useEffect(() => {
    if (authStatus.authenticated) {
      void loadAdminCategories();
    }
  }, [authStatus.authenticated, loadAdminCategories]);

  const handleSetupAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (!ownerName.trim() || !email.trim()) {
      setAuthError('Enter your name and owner email address.');
      return;
    }
    if (password.length < 8) {
      setAuthError('Choose a password of at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setAuthError('Passwords do not match.');
      return;
    }
    setAuthSubmitting(true);
    const res = await apiFetch<{ authenticated: boolean; actor: AdminActorInfo }>(
      '/admin/setup',
      {
        method: 'POST',
        body: JSON.stringify({
          name: ownerName.trim(),
          email: email.trim(),
          password,
        }),
      }
    );
    setAuthSubmitting(false);
    if (!res.ok) {
      setAuthError(res.error ?? 'Could not configure owner account.');
      return;
    }
    setPassword('');
    setConfirmPassword('');
    setAuthStatus({
      authenticated: true,
      actor: res.data?.actor ?? null,
      needsSetup: false,
      usingEnvPasscode: false,
    });
    showToast('Owner account created');
  };

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (!password) {
      setAuthError('Enter your admin password.');
      return;
    }
    setAuthSubmitting(true);
    const res = await apiFetch<{
      authenticated?: boolean;
      actor?: AdminActorInfo;
      requiresTwoStep?: boolean;
      challengeToken?: string;
      previewCode?: string;
    }>('/admin/login', {
      method: 'POST',
      body: JSON.stringify({ email: email.trim(), password }),
    });
    setAuthSubmitting(false);
    if (!res.ok) {
      setAuthError(res.error ?? 'Email or password is incorrect.');
      return;
    }
    if (res.data?.requiresTwoStep && res.data.challengeToken) {
      setTwoStepChallenge({
        challengeToken: res.data.challengeToken,
        previewCode: res.data.previewCode,
      });
      setTwoStepCode('');
      return;
    }
    setPassword('');
    setAuthStatus((prev) => ({
      ...prev,
      authenticated: true,
      actor: res.data?.actor ?? null,
    }));
    showToast('Signed in to Bamsthetics Studio');
  };

  const handleVerifyTwoStep = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!twoStepChallenge) return;
    setAuthError('');
    setAuthSubmitting(true);
    const res = await apiFetch<{ authenticated: boolean; actor: AdminActorInfo }>(
      '/admin/login/verify-2fa',
      {
        method: 'POST',
        body: JSON.stringify({
          challengeToken: twoStepChallenge.challengeToken,
          code: twoStepCode.trim(),
        }),
      }
    );
    setAuthSubmitting(false);
    if (!res.ok) {
      setAuthError(res.error ?? 'Incorrect verification code.');
      return;
    }
    setTwoStepChallenge(null);
    setPassword('');
    setTwoStepCode('');
    setAuthStatus((prev) => ({
      ...prev,
      authenticated: true,
      actor: res.data?.actor ?? null,
    }));
    showToast('Two-step sign-in verified');
  };

  const handleAdminLogout = async () => {
    await apiFetch('/admin/logout', { method: 'POST' });
    setAuthStatus((prev) => ({ ...prev, authenticated: false, actor: null }));
    setAdminCategories([]);
    showToast('Signed out of studio admin');
  };

  /* --------------------------- Category Handlers --------------------------- */

  const slugifyText = (raw: string) =>
    raw
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setCatError('');
    if (!newCatName.trim()) {
      setCatError('Enter a category name.');
      return;
    }
    const res = await apiFetch<{ category: Category }>('/admin/categories', {
      method: 'POST',
      body: JSON.stringify({
        name: newCatName.trim(),
        slug: slugifyText(newCatSlug || newCatName),
        description: newCatDesc.trim(),
        image: newCatImage.trim() || undefined,
        visible: newCatVisible,
        showWhenEmpty: newCatShowWhenEmpty,
      }),
    });
    if (!res.ok) {
      setCatError(res.error ?? 'Could not create category.');
      return;
    }
    setNewCatName('');
    setNewCatSlug('');
    setSlugTouched(false);
    setNewCatDesc('');
    setNewCatImage('');
    setNewCatVisible(true);
    setNewCatShowWhenEmpty(false);
    await loadAdminCategories();
    await refreshCatalog();
    showToast('Category created');
  };

  const handleSaveCategory = async (cat: Category) => {
    const key = cat.id || cat.slug;
    const draft = catEdits[key];
    if (!draft) return;
    setCatError('');
    const res = await apiFetch(`/admin/categories/${encodeURIComponent(key)}`, {
      method: 'PUT',
      body: JSON.stringify(draft),
    });
    if (!res.ok) {
      setCatError(res.error ?? 'Could not update category.');
      return;
    }
    await loadAdminCategories();
    await refreshCatalog();
    showToast(`Saved ${draft.name}`);
  };

  const handleReorderCategory = async (index: number, dir: -1 | 1) => {
    const targetIdx = index + dir;
    if (targetIdx < 0 || targetIdx >= adminCategories.length) return;
    const nextOrder = [...adminCategories];
    const tmp = nextOrder[index];
    nextOrder[index] = nextOrder[targetIdx];
    nextOrder[targetIdx] = tmp;
    const orderedIds = nextOrder.map((c) => c.id || c.slug);
    const res = await apiFetch('/admin/categories/reorder', {
      method: 'PUT',
      body: JSON.stringify({ orderedIds }),
    });
    if (res.ok) {
      await loadAdminCategories();
      await refreshCatalog();
      showToast('Updated category order');
    }
  };

  const handleDeleteCategory = (cat: Category) => {
    const count = cat.productCount ?? 0;
    if (count > 0) {
      setCatError(
        `Cannot delete "${cat.name}" because it holds ${count} product(s). Move those products first or hide the category instead.`
      );
      return;
    }
    const key = cat.id || cat.slug;
    setConfirmState({
      title: `Delete "${cat.name}"?`,
      message: `Remove empty category "${cat.name}" from menus and the storefront?`,
      confirmLabel: 'Delete category',
      danger: true,
      onConfirm: async () => {
        setCatError('');
        const res = await apiFetch(`/admin/categories/${encodeURIComponent(key)}`, {
          method: 'DELETE',
        });
        if (!res.ok) {
          setCatError(res.error ?? 'Could not delete category.');
          return;
        }
        await loadAdminCategories();
        await refreshCatalog();
        showToast('Category deleted');
      },
    });
  };

  const handleAssignProducts = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignCatId || assignProductIds.length === 0) return;
    setCatError('');
    const res = await apiFetch<{ moved: number }>(
      `/admin/categories/${encodeURIComponent(assignCatId)}/products`,
      {
        method: 'POST',
        body: JSON.stringify({ productIds: assignProductIds, mode: assignMode }),
      }
    );
    if (!res.ok) {
      setCatError(res.error ?? 'Could not reassign products.');
      return;
    }
    setAssignProductIds([]);
    await loadAdminCategories();
    await refreshCatalog();
    showToast(
      `${assignMode === 'add' ? 'Added' : 'Moved'} ${res.data?.moved ?? 0} product(s)`
    );
  };

  const actorRole: AdminRole = authStatus.actor?.role === 'staff' ? 'staff' : 'owner';

  const visibleModules = useMemo(
    () => ADMIN_MODULES.filter((m) => !m.ownerOnly || actorRole === 'owner'),
    [actorRole]
  );

  if (loadingAuth) {
    return (
      <div className="min-h-screen bg-[#FCE7EE] flex items-center justify-center px-4 text-sm text-[#7C5666]">
        Checking studio session…
      </div>
    );
  }

  /* --------------------------- Unauthenticated Login View --------------------------- */

  if (!authStatus.authenticated) {
    return (
      <div className="min-h-screen bg-[#FCE7EE] flex flex-col items-center justify-center px-4 py-12">
        <div className="mb-6">
          <BrandMonogram size="md" />
        </div>
        <div className="w-full max-w-[440px] bg-[#FFF6F9] border border-[#F5C3D3] rounded-2xl p-6 sm:p-8 space-y-5">
          <div className="space-y-1">
            <p className="text-xs text-[#7C5666]">Bamsthetics.ng · Private Studio</p>
            <h1 className="font-display text-3xl font-bold text-[#3A1626]">
              {twoStepChallenge
                ? 'Two-step verification'
                : authStatus.needsSetup
                  ? 'Set up store owner'
                  : 'Studio sign in'}
            </h1>
            <p className="text-sm text-[#7C5666]">
              {twoStepChallenge
                ? 'Enter the 6-digit verification code to finish signing in as Owner.'
                : authStatus.needsSetup
                  ? 'Create the initial store owner login to manage products, orders, refunds, and settings.'
                  : 'Sign in with your studio email and password.'}
            </p>
          </div>

          {authError && (
            <div
              role="alert"
              className="flex items-start gap-2 p-3 rounded-lg bg-[#FCE7EE] border border-[#9C1F4C]/30 text-sm text-[#9C1F4C] font-medium"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{authError}</span>
            </div>
          )}

          {twoStepChallenge ? (
            <form onSubmit={handleVerifyTwoStep} className="space-y-4">
              {twoStepChallenge.previewCode && (
                <div className="p-3 rounded-lg bg-[#FCE7EE] border border-[#F5C3D3] text-xs text-[#3A1626]">
                  Verification code: <strong>{twoStepChallenge.previewCode}</strong>
                </div>
              )}
              <div>
                <label
                  htmlFor="admin-2fa-code"
                  className="block text-sm font-medium text-[#3A1626] mb-1"
                >
                  6-digit code
                </label>
                <input
                  id="admin-2fa-code"
                  type="text"
                  inputMode="numeric"
                  value={twoStepCode}
                  onChange={(e) => setTwoStepCode(e.target.value)}
                  className="w-full px-3.5 py-2.5 min-h-[44px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-[#3A1626]"
                />
              </div>
              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full py-3 min-h-[46px] rounded-lg bg-[#D13069] hover:bg-[#9C1F4C] text-white text-sm font-medium cursor-pointer"
              >
                {authSubmitting ? 'Verifying…' : 'Verify & enter studio'}
              </button>
              <button
                type="button"
                onClick={() => setTwoStepChallenge(null)}
                className="w-full text-xs text-[#7C5666] hover:text-[#D13069] cursor-pointer"
              >
                Back to sign in
              </button>
            </form>
          ) : (
            <form
              onSubmit={authStatus.needsSetup ? handleSetupAdmin : handleAdminLogin}
              className="space-y-4"
              noValidate
            >
              {authStatus.needsSetup && (
                <div>
                  <label
                    htmlFor="admin-owner-name"
                    className="block text-sm font-medium text-[#3A1626] mb-1"
                  >
                    Owner name
                  </label>
                  <input
                    id="admin-owner-name"
                    type="text"
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    className="w-full px-3.5 py-2.5 min-h-[44px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-[#3A1626]"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="admin-email"
                  className="block text-sm font-medium text-[#3A1626] mb-1"
                >
                  Email address
                </label>
                <input
                  id="admin-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="owner@bamsthetics.ng"
                  className="w-full px-3.5 py-2.5 min-h-[44px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-[#3A1626]"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-pass"
                  className="block text-sm font-medium text-[#3A1626] mb-1"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="admin-pass"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-3.5 pr-11 py-2.5 min-h-[44px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-[#3A1626]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#7C5666] hover:text-[#D13069] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {authStatus.needsSetup && (
                <div>
                  <label
                    htmlFor="admin-pass-confirm"
                    className="block text-sm font-medium text-[#3A1626] mb-1"
                  >
                    Confirm password
                  </label>
                  <input
                    id="admin-pass-confirm"
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 min-h-[44px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-[#3A1626]"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full inline-flex items-center justify-center gap-2 py-3 min-h-[46px] rounded-lg bg-[#D13069] hover:bg-[#9C1F4C] text-white text-sm font-medium cursor-pointer disabled:opacity-60"
              >
                <Lock className="w-4 h-4" aria-hidden="true" />
                <span>
                  {authSubmitting
                    ? 'Checking…'
                    : authStatus.needsSetup
                      ? 'Create owner account'
                      : 'Sign in'}
                </span>
              </button>
            </form>
          )}

          <div className="pt-2 border-t border-[#F5C3D3] text-center">
            <a
              href="#/"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('#/');
              }}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#7C5666] hover:text-[#D13069]"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Return to storefront</span>
            </a>
          </div>
        </div>
      </div>
    );
  }

  /* --------------------------- Authenticated Workspace --------------------------- */

  return (
    <div className="min-h-screen bg-[#FCE7EE] text-[#3A1626] flex flex-col lg:flex-row pb-20 lg:pb-0">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 flex-col bg-[#FFF6F9] border-r border-[#F5C3D3] p-5 justify-between">
        <div className="space-y-6">
          <div className="space-y-1 border-b border-[#F5C3D3] pb-4">
            <BrandMonogram size="sm" />
            <p className="text-xs text-[#7C5666] pt-1">
              Store Management ·{' '}
              <span className="font-semibold text-[#D13069] uppercase">{actorRole}</span>
            </p>
          </div>

          <nav aria-label="Admin sections" className="space-y-1">
            {visibleModules.map((mod) => {
              const Icon = mod.icon;
              const active = activeTab === mod.id;
              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => setActiveTab(mod.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#D13069] text-white'
                      : 'text-[#3A1626] hover:bg-[#FCE7EE]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{mod.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="pt-4 border-t border-[#F5C3D3] space-y-2 text-xs">
          <p className="font-medium text-[#3A1626] truncate">
            {authStatus.actor?.name || 'Studio Owner'}
          </p>
          <p className="text-[#7C5666] truncate">{authStatus.actor?.email}</p>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 bg-[#FFF6F9]/95 backdrop-blur border-b border-[#F5C3D3] px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 lg:hidden">
            <span className="font-display font-bold text-lg text-[#D13069]">
              Bamsthetics Admin
            </span>
            <span className="px-2 py-0.5 rounded bg-[#FCE7EE] border border-[#F5C3D3] text-[10px] font-semibold uppercase text-[#9C1F4C]">
              {actorRole}
            </span>
          </div>

          <div className="relative flex-1 max-w-md hidden sm:block">
            <Search className="w-4 h-4 text-[#7C5666] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={globalSearch}
              onChange={(e) => {
                setGlobalSearch(e.target.value);
                if (activeTab === 'overview' && e.target.value.trim()) {
                  setActiveTab('orders');
                }
              }}
              placeholder="Quick search orders (#BMS, customer, phone)…"
              className="w-full pl-9 pr-3 py-1.5 min-h-[38px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm text-[#3A1626]"
            />
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <a
              href="#/"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('#/');
              }}
              className="px-3 py-1.5 min-h-[36px] inline-flex items-center rounded-lg border border-[#F5C3D3] bg-[#FCE7EE] text-xs font-medium text-[#3A1626] hover:border-[#D13069]"
            >
              View storefront
            </a>
            <button
              type="button"
              onClick={handleAdminLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg border border-[#F5C3D3] bg-[#FFF6F9] hover:border-[#9C1F4C] text-xs font-medium text-[#9C1F4C] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </header>

        {/* Mobile Quick Module Strip */}
        <div className="lg:hidden border-b border-[#F5C3D3] bg-[#FFF6F9] px-3 py-2 flex gap-2 overflow-x-auto">
          {visibleModules.map((mod) => (
            <button
              key={mod.id}
              type="button"
              onClick={() => setActiveTab(mod.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                activeTab === mod.id
                  ? 'bg-[#D13069] text-white'
                  : 'bg-[#FCE7EE] text-[#3A1626]'
              }`}
            >
              {mod.label}
            </button>
          ))}
        </div>

        <main className="p-4 sm:p-6 lg:p-8 max-w-[1200px] w-full mx-auto space-y-6">
          {activeTab === 'overview' && (
            <AdminOverviewModule onJumpToModule={(tab) => setActiveTab(tab as AdminTab)} />
          )}

          {activeTab === 'orders' && (
            <AdminOrdersModule
              role={actorRole}
              globalSearch={globalSearch}
              showToast={showToast}
              askConfirm={setConfirmState}
            />
          )}

          {activeTab === 'products' && (
            <AdminProductsModule
              categories={adminCategories}
              onCatalogChanged={refreshCatalog}
              onCategoriesChanged={loadAdminCategories}
              showToast={showToast}
              askConfirm={setConfirmState}
            />
          )}

          {activeTab === 'categories' && (
            <div className="space-y-8">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#3A1626]">
                  Categories ({adminCategories.length})
                </h2>
                <p className="text-sm text-[#7C5666]">
                  Create, reorder, edit page links, hide, or assign products across categories. Renaming a link redirects the old link automatically.
                </p>
              </div>

              {catError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 p-3 rounded-lg bg-[#FCE7EE] border border-[#9C1F4C]/30 text-sm text-[#9C1F4C] font-medium"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{catError}</span>
                </div>
              )}

              <form
                onSubmit={handleCreateCategory}
                className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl p-5 sm:p-6 space-y-4"
              >
                <h3 className="font-display text-xl font-bold text-[#3A1626]">
                  Add category
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                  <div className="md:col-span-4">
                    <label
                      htmlFor="new-cat-name"
                      className="block text-xs font-medium text-[#3A1626] mb-1"
                    >
                      Name (required)
                    </label>
                    <input
                      id="new-cat-name"
                      type="text"
                      value={newCatName}
                      onChange={(e) => {
                        const val = e.target.value;
                        setNewCatName(val);
                        if (!slugTouched) setNewCatSlug(slugifyText(val));
                      }}
                      placeholder="e.g. Gift Sets"
                      className="w-full px-3.5 py-2 min-h-[42px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm text-[#3A1626]"
                    />
                  </div>
                  <div className="md:col-span-4">
                    <label
                      htmlFor="new-cat-slug"
                      className="block text-xs font-medium text-[#3A1626] mb-1"
                    >
                      Page link (/category/{newCatSlug || 'slug'})
                    </label>
                    <input
                      id="new-cat-slug"
                      type="text"
                      value={newCatSlug}
                      onChange={(e) => {
                        setSlugTouched(true);
                        setNewCatSlug(slugifyText(e.target.value));
                      }}
                      placeholder="gift-sets"
                      className="w-full px-3.5 py-2 min-h-[42px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm text-[#3A1626]"
                    />
                  </div>
                  <div className="md:col-span-4">
                    <label
                      htmlFor="new-cat-image"
                      className="block text-xs font-medium text-[#3A1626] mb-1"
                    >
                      Photo URL (optional)
                    </label>
                    <input
                      id="new-cat-image"
                      type="text"
                      value={newCatImage}
                      onChange={(e) => setNewCatImage(e.target.value)}
                      placeholder="/src/assets/images/..."
                      className="w-full px-3.5 py-2 min-h-[42px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm text-[#3A1626]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                  <div className="md:col-span-6">
                    <label
                      htmlFor="new-cat-desc"
                      className="block text-xs font-medium text-[#3A1626] mb-1"
                    >
                      Description (optional)
                    </label>
                    <input
                      id="new-cat-desc"
                      type="text"
                      value={newCatDesc}
                      onChange={(e) => setNewCatDesc(e.target.value)}
                      placeholder="Wrapped bundles ready for birthdays and celebrations"
                      className="w-full px-3.5 py-2 min-h-[42px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm text-[#3A1626]"
                    />
                  </div>
                  <div className="md:col-span-4 flex flex-wrap items-center gap-4 pb-2">
                    <label className="inline-flex items-center gap-1.5 text-xs text-[#3A1626] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newCatVisible}
                        onChange={(e) => setNewCatVisible(e.target.checked)}
                        className="accent-[#D13069]"
                      />
                      <span>Visible</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 text-xs text-[#3A1626] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newCatShowWhenEmpty}
                        onChange={(e) => setNewCatShowWhenEmpty(e.target.checked)}
                        className="accent-[#D13069]"
                      />
                      <span>Keep visible when empty</span>
                    </label>
                  </div>
                  <div className="md:col-span-2">
                    <button
                      type="submit"
                      className="w-full py-2.5 min-h-[42px] rounded-lg bg-[#D13069] hover:bg-[#9C1F4C] text-white text-sm font-medium cursor-pointer"
                    >
                      Save category
                    </button>
                  </div>
                </div>
              </form>

              <div className="space-y-4">
                {adminCategories.map((cat, idx) => {
                  const key = cat.id || cat.slug;
                  const draft = catEdits[key] || {
                    name: cat.name,
                    slug: cat.slug,
                    description: cat.description,
                    image: cat.image || '',
                    sortOrder: cat.sortOrder ?? 1,
                    visible: cat.visible !== false,
                    showWhenEmpty: Boolean(cat.showWhenEmpty),
                  };
                  const count = cat.productCount ?? 0;
                  return (
                    <div
                      key={key}
                      className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl p-5 space-y-3"
                    >
                      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                        <div className="md:col-span-3">
                          <label className="block text-[11px] text-[#7C5666] mb-1">
                            Name
                          </label>
                          <input
                            type="text"
                            value={draft.name}
                            onChange={(e) =>
                              setCatEdits((prev) => ({
                                ...prev,
                                [key]: { ...draft, name: e.target.value },
                              }))
                            }
                            className="w-full px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm text-[#3A1626]"
                          />
                        </div>
                        <div className="md:col-span-3">
                          <label className="block text-[11px] text-[#7C5666] mb-1">
                            Link (/category/{draft.slug})
                          </label>
                          <input
                            type="text"
                            value={draft.slug}
                            onChange={(e) =>
                              setCatEdits((prev) => ({
                                ...prev,
                                [key]: { ...draft, slug: slugifyText(e.target.value) },
                              }))
                            }
                            className="w-full px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm text-[#3A1626]"
                          />
                        </div>
                        <div className="md:col-span-3">
                          <label className="block text-[11px] text-[#7C5666] mb-1">
                            Description
                          </label>
                          <input
                            type="text"
                            value={draft.description}
                            onChange={(e) =>
                              setCatEdits((prev) => ({
                                ...prev,
                                [key]: { ...draft, description: e.target.value },
                              }))
                            }
                            className="w-full px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm text-[#3A1626]"
                          />
                        </div>
                        <div className="md:col-span-3">
                          <label className="block text-[11px] text-[#7C5666] mb-1">
                            Photo URL
                          </label>
                          <input
                            type="text"
                            value={draft.image}
                            onChange={(e) =>
                              setCatEdits((prev) => ({
                                ...prev,
                                [key]: { ...draft, image: e.target.value },
                              }))
                            }
                            className="w-full px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm text-[#3A1626]"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                        <div className="flex flex-wrap items-center gap-4 text-xs text-[#7C5666]">
                          <span className="font-medium text-[#3A1626]">
                            {count} product(s)
                          </span>
                          <label className="inline-flex items-center gap-1.5 text-[#3A1626] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={draft.visible}
                              onChange={(e) =>
                                setCatEdits((prev) => ({
                                  ...prev,
                                  [key]: { ...draft, visible: e.target.checked },
                                }))
                              }
                              className="accent-[#D13069]"
                            />
                            <span>Visible</span>
                          </label>
                          <label className="inline-flex items-center gap-1.5 text-[#3A1626] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={draft.showWhenEmpty}
                              onChange={(e) =>
                                setCatEdits((prev) => ({
                                  ...prev,
                                  [key]: { ...draft, showWhenEmpty: e.target.checked },
                                }))
                              }
                              className="accent-[#D13069]"
                            />
                            <span>Show when empty</span>
                          </label>
                          <a
                            href={`#/category/${cat.slug}`}
                            onClick={(e) => {
                              e.preventDefault();
                              onNavigate(`#/category/${cat.slug}`);
                            }}
                            className="inline-flex items-center gap-1 text-[#D13069] hover:underline"
                          >
                            <span>View page</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleReorderCategory(idx, -1)}
                            aria-label={`Move ${cat.name} up`}
                            className="p-2 min-h-[36px] rounded-lg border border-[#F5C3D3] text-[#3A1626] disabled:opacity-40 cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === adminCategories.length - 1}
                            onClick={() => handleReorderCategory(idx, 1)}
                            aria-label={`Move ${cat.name} down`}
                            className="p-2 min-h-[36px] rounded-lg border border-[#F5C3D3] text-[#3A1626] disabled:opacity-40 cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveCategory(cat)}
                            className="px-3.5 py-2 min-h-[36px] rounded-lg bg-[#D13069] hover:bg-[#9C1F4C] text-white text-xs font-medium cursor-pointer"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCategory(cat)}
                            aria-label={`Delete ${cat.name}`}
                            title={
                              count > 0
                                ? `Move or remove ${count} product(s) before deleting`
                                : `Delete ${cat.name}`
                            }
                            className={`p-2 min-h-[36px] rounded-lg border cursor-pointer ${
                              count > 0
                                ? 'border-[#F5C3D3] text-[#7C5666] opacity-60'
                                : 'border-[#F5C3D3] text-[#9C1F4C] hover:border-[#9C1F4C]'
                            }`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <form
                onSubmit={handleAssignProducts}
                className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-xl font-bold text-[#3A1626]">
                      Assign products to a category
                    </h3>
                    <p className="text-xs text-[#7C5666]">
                      Move products exclusively into a category, or add them to an additional category.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={assignMode}
                      onChange={(e) => setAssignMode(e.target.value as 'move' | 'add')}
                      aria-label="Assignment mode"
                      className="px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm text-[#3A1626]"
                    >
                      <option value="move">Move into category</option>
                      <option value="add">Add to category</option>
                    </select>
                    <select
                      value={assignCatId}
                      onChange={(e) => setAssignCatId(e.target.value)}
                      aria-label="Destination category"
                      className="px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm text-[#3A1626]"
                    >
                      {adminCategories.map((c) => (
                        <option key={c.id || c.slug} value={c.id || c.slug}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="submit"
                      disabled={assignProductIds.length === 0}
                      className="px-4 py-2 min-h-[40px] rounded-lg bg-[#D13069] hover:bg-[#9C1F4C] disabled:opacity-50 text-white text-sm font-medium cursor-pointer"
                    >
                      {assignMode === 'add' ? 'Add' : 'Move'} selected ({assignProductIds.length})
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {products.map((prod) => {
                    const isSelected = assignProductIds.includes(prod.id);
                    return (
                      <label
                        key={prod.id}
                        className={`flex items-center gap-2.5 p-2.5 rounded-lg border text-xs cursor-pointer ${
                          isSelected
                            ? 'bg-[#FCE7EE] border-[#D13069]'
                            : 'bg-[#FCE7EE]/35 border-[#F5C3D3]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setAssignProductIds((prev) => [...prev, prod.id]);
                            } else {
                              setAssignProductIds((prev) =>
                                prev.filter((id) => id !== prod.id)
                              );
                            }
                          }}
                          className="accent-[#D13069]"
                        />
                        <span className="text-[#3A1626] font-medium truncate">
                          {prod.name}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </form>
            </div>
          )}

          {activeTab === 'transactions' && (
            <AdminTransactionsModule
              role={actorRole}
              showToast={showToast}
              askConfirm={setConfirmState}
            />
          )}

          {activeTab === 'complaints' && (
            <AdminComplaintsModule showToast={showToast} />
          )}

          {activeTab === 'customers' && <AdminCustomersModule />}

          {activeTab === 'discounts' && actorRole === 'owner' && (
            <AdminDiscountsModule showToast={showToast} />
          )}

          {activeTab === 'reviews' && <AdminReviewsModule showToast={showToast} />}

          {activeTab === 'newsletter' && <AdminNewsletterModule />}

          {activeTab === 'settings' && actorRole === 'owner' && (
            <AdminSettingsModule showToast={showToast} />
          )}

          {activeTab === 'staff' && actorRole === 'owner' && (
            <AdminStaffModule showToast={showToast} />
          )}

          {activeTab === 'activity' && <AdminActivityModule />}
        </main>
      </div>

      {/* Fixed Phone Bottom Nav */}
      <nav
        aria-label="Mobile admin navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#FFF6F9] border-t border-[#F5C3D3] grid grid-cols-5"
      >
        {(['overview', 'orders', 'products', 'complaints', 'activity'] as AdminTab[]).map(
          (id) => {
            const mod = ADMIN_MODULES.find((m) => m.id === id)!;
            const Icon = mod.icon;
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`py-2 flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer ${
                  active ? 'text-[#D13069]' : 'text-[#7C5666]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{mod.label}</span>
              </button>
            );
          }
        )}
      </nav>

      <ConfirmModal state={confirmState} onClose={() => setConfirmState(null)} />
    </div>
  );
};
