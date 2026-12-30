import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Heart,
  LogOut,
  MapPin,
  MessageSquareWarning,
  Package,
  Plus,
  Receipt,
  Settings,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  NIGERIAN_STATES,
  SavedAddress,
  formatNaira,
  isValidNigerianPhone,
} from '../data/store';

export type AccountSectionId =
  | 'account'
  | 'profile'
  | 'addresses'
  | 'orders'
  | 'wishlist'
  | 'transactions'
  | 'complaints'
  | 'settings';

interface AccountShellProps {
  activeSection: AccountSectionId;
  onNavigate: (hash: string) => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}

export const AccountShell: React.FC<AccountShellProps> = ({
  activeSection,
  onNavigate,
  title,
  subtitle,
  children,
}) => {
  const { user, authReady, logout, setReturnToHash } = useAuth();

  useEffect(() => {
    if (authReady && !user) {
      setReturnToHash(`#/${activeSection}`);
      onNavigate('#/login');
    }
  }, [authReady, user, activeSection, onNavigate, setReturnToHash]);

  if (!authReady) {
    return (
      <div className="max-w-[1200px] mx-auto px-4 py-16 text-center text-sm text-[#7C5666]">
        Loading account…
      </div>
    );
  }

  if (!user) return null;

  const navItems: Array<{
    id: AccountSectionId;
    label: string;
    hash: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'account', label: 'My account', hash: '#/account', icon: User },
    { id: 'profile', label: 'Profile', hash: '#/profile', icon: User },
    { id: 'addresses', label: 'Addresses', hash: '#/addresses', icon: MapPin },
    { id: 'orders', label: 'Orders', hash: '#/orders', icon: Package },
    { id: 'wishlist', label: 'Wishlist', hash: '#/wishlist', icon: Heart },
    {
      id: 'transactions',
      label: 'Transactions',
      hash: '#/transactions',
      icon: Receipt,
    },
    {
      id: 'complaints',
      label: 'Complaints',
      hash: '#/complaints',
      icon: MessageSquareWarning,
    },
    { id: 'settings', label: 'Settings', hash: '#/settings', icon: Settings },
  ];

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <aside className="lg:col-span-3">
          <div className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl p-3 lg:p-4">
            <nav
              aria-label="Account navigation"
              className="flex lg:flex-col gap-1.5 overflow-x-auto pb-1 lg:pb-0"
            >
              {navItems.map(({ id, label, hash, icon: Icon }) => {
                const active = activeSection === id;
                return (
                  <a
                    key={id}
                    href={hash}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate(hash);
                    }}
                    className={`inline-flex items-center gap-2.5 px-3.5 py-2.5 min-h-[40px] rounded-lg text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'bg-[#D13069] text-white'
                        : 'text-[#3A1626] hover:bg-[#FCE7EE] hover:text-[#D13069]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{label}</span>
                  </a>
                );
              })}
              <button
                type="button"
                onClick={async () => {
                  await logout();
                  onNavigate('#/');
                }}
                className="inline-flex items-center gap-2.5 px-3.5 py-2.5 min-h-[40px] rounded-lg text-sm font-medium whitespace-nowrap shrink-0 text-[#9C1F4C] hover:bg-[#FCE7EE] transition-colors cursor-pointer lg:mt-2 lg:border-t lg:border-[#F5C3D3] lg:rounded-t-none lg:pt-3"
              >
                <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Log out</span>
              </button>
            </nav>
          </div>
        </aside>

        <section className="lg:col-span-9 space-y-6">
          <div className="border-b border-[#F5C3D3] pb-4 space-y-1">
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#3A1626]">
              {title}
            </h1>
            {subtitle && <p className="text-sm text-[#7C5666]">{subtitle}</p>}
          </div>
          {children}
        </section>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 1. My Account Overview                                                     */
/* -------------------------------------------------------------------------- */

export const AccountOverviewPage: React.FC<{
  onNavigate: (hash: string) => void;
}> = ({ onNavigate }) => {
  const { user, orders, wishlistIds, logout } = useAuth();
  if (!user) {
    return (
      <AccountShell
        activeSection="account"
        onNavigate={onNavigate}
        title="My account"
      >
        <div />
      </AccountShell>
    );
  }

  const firstName = user.fullName.split(' ')[0] || user.fullName;
  const recentOrders = orders.slice(0, 4);

  return (
    <AccountShell
      activeSection="account"
      onNavigate={onNavigate}
      title={`Hello, ${firstName}`}
      subtitle={`Signed in as ${user.email}`}
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('#/profile')}
          className="text-left bg-[#FFF6F9] border border-[#F5C3D3] hover:border-[#D13069] rounded-xl p-5 space-y-1 transition-colors cursor-pointer"
        >
          <p className="font-display text-lg font-bold text-[#3A1626]">Profile</p>
          <p className="text-xs text-[#7C5666]">
            {user.homeAddress?.city
              ? `Home: ${user.homeAddress.city}, ${user.homeAddress.state}`
              : 'Add your personal details & home address'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('#/addresses')}
          className="text-left bg-[#FFF6F9] border border-[#F5C3D3] hover:border-[#D13069] rounded-xl p-5 space-y-1 transition-colors cursor-pointer"
        >
          <p className="font-display text-lg font-bold text-[#3A1626]">
            Addresses ({user.addresses.length})
          </p>
          <p className="text-xs text-[#7C5666]">
            Manage delivery destinations for faster checkout
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('#/settings')}
          className="text-left bg-[#FFF6F9] border border-[#F5C3D3] hover:border-[#D13069] rounded-xl p-5 space-y-1 transition-colors cursor-pointer"
        >
          <p className="font-display text-lg font-bold text-[#3A1626]">Settings</p>
          <p className="text-xs text-[#7C5666]">
            Password, notifications, and preferences
          </p>
        </button>
      </div>

      <div className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-xl font-bold text-[#3A1626]">
            Recent orders
          </h2>
          <a
            href="#/orders"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('#/orders');
            }}
            className="text-sm font-medium text-[#D13069] hover:text-[#9C1F4C]"
          >
            View all orders →
          </a>
        </div>

        {recentOrders.length === 0 ? (
          <div className="py-6 text-center space-y-3">
            <p className="text-sm text-[#7C5666]">
              No orders yet. Find something pretty.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('#/shop')}
              className="px-5 py-2.5 min-h-[40px] rounded-lg bg-[#D13069] hover:bg-[#9C1F4C] text-white text-sm font-medium cursor-pointer"
            >
              Browse the shop
            </button>
          </div>
        ) : (
          <div className="divide-y divide-[#F5C3D3]">
            {recentOrders.map((order) => (
              <div
                key={order.orderNumber}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div>
                  <a
                    href={`#/orders/${order.orderNumber}`}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate(`#/orders/${order.orderNumber}`);
                    }}
                    className="font-medium text-[#3A1626] hover:text-[#D13069]"
                  >
                    Order #{order.orderNumber}
                  </a>
                  <p className="text-xs text-[#7C5666]">
                    Flutterwave Ref: {order.reference} ·{' '}
                    {new Date(order.createdAt).toLocaleDateString('en-NG')}
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-xs font-medium text-[#9C1F4C]">
                    {order.status}
                  </span>
                  <span className="font-display font-bold text-[#D13069] tabular-nums">
                    {formatNaira(order.totalNaira)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
        <p className="text-sm text-[#7C5666]">
          Saved in your wishlist:{' '}
          <strong className="text-[#3A1626]">{wishlistIds.length}</strong> item
          {wishlistIds.length === 1 ? '' : 's'}
        </p>
        <button
          type="button"
          onClick={async () => {
            await logout();
            onNavigate('#/');
          }}
          className="px-4 py-2 min-h-[40px] rounded-lg border border-[#F5C3D3] bg-[#FFF6F9] hover:border-[#D13069] text-sm font-medium text-[#9C1F4C] cursor-pointer"
        >
          Log out
        </button>
      </div>
    </AccountShell>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. Profile Page                                                            */
/* -------------------------------------------------------------------------- */

export const ProfilePage: React.FC<{ onNavigate: (hash: string) => void }> = ({
  onNavigate,
}) => {
  const { user, updateProfile, confirmPendingEmail } = useAuth();

  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [street, setStreet] = useState(user?.homeAddress?.street ?? '');
  const [landmark, setLandmark] = useState(user?.homeAddress?.landmark ?? '');
  const [city, setCity] = useState(user?.homeAddress?.city ?? '');
  const [state, setState] = useState(user?.homeAddress?.state ?? 'Ogun');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setFullName(user.fullName);
      setEmail(user.email);
      setPhone(user.phone);
      setStreet(user.homeAddress?.street ?? '');
      setLandmark(user.homeAddress?.landmark ?? '');
      setCity(user.homeAddress?.city ?? '');
      setState(user.homeAddress?.state ?? 'Ogun');
    }
  }, [user]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrs: Record<string, string> = {};
    if (!fullName.trim()) nextErrs.fullName = 'Full name is required';
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrs.email = 'Enter a valid email address';
    }
    if (!phone.trim() || !isValidNigerianPhone(phone.trim())) {
      nextErrs.phone =
        'Enter an 11-digit Nigerian number starting with 0, or +234 format';
    }

    const anyHomeField = street.trim() || city.trim();
    if (anyHomeField && (!street.trim() || !city.trim())) {
      nextErrs.homeAddress =
        'Include both street address and city/town to save your home address';
    }

    setErrors(nextErrs);
    setFormError('');
    if (Object.keys(nextErrs).length > 0) return;

    setSaving(true);
    const res = await updateProfile({
      fullName,
      email,
      phone,
      homeAddress:
        street.trim() && city.trim()
          ? {
              street: street.trim(),
              landmark: landmark.trim(),
              city: city.trim(),
              state,
            }
          : undefined,
    });
    setSaving(false);

    if (!res.ok) {
      setFormError(res.error ?? 'Could not save profile');
    }
  };

  return (
    <AccountShell
      activeSection="profile"
      onNavigate={onNavigate}
      title="Profile"
      subtitle="Your personal details and home address (Nigeria)."
    >
      <form
        onSubmit={handleSave}
        className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl p-6 sm:p-8 space-y-6"
        noValidate
      >
        {formError && (
          <div
            role="alert"
            className="flex items-start gap-2 p-3 rounded-lg bg-[#FCE7EE] border border-[#9C1F4C]/30 text-sm text-[#9C1F4C] font-medium"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>Error: {formError}</span>
          </div>
        )}

        {user?.pendingEmail && (
          <div className="p-3.5 rounded-lg bg-[#FCE7EE] border border-[#F5C3D3] flex flex-wrap items-center justify-between gap-3 text-sm">
            <span className="text-[#3A1626]">
              Confirmation link sent to <strong>{user.pendingEmail}</strong>.
            </span>
            <button
              type="button"
              onClick={confirmPendingEmail}
              className="text-xs font-medium text-[#D13069] hover:text-[#9C1F4C] underline cursor-pointer"
            >
              Confirm email change now
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label
              htmlFor="prof-name"
              className="block text-sm font-medium text-[#3A1626] mb-1"
            >
              Full name
            </label>
            <input
              id="prof-name"
              type="text"
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3.5 py-2.5 min-h-[44px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-[#3A1626] focus:border-[#D13069] focus:outline-none"
            />
            {errors.fullName && (
              <p role="alert" className="text-xs text-[#9C1F4C] mt-1 font-medium">
                {errors.fullName}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="prof-email"
              className="block text-sm font-medium text-[#3A1626] mb-1"
            >
              Email
            </label>
            <input
              id="prof-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 min-h-[44px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-[#3A1626] focus:border-[#D13069] focus:outline-none"
            />
            <p className="text-xs text-[#7C5666] mt-1">
              Changing your email sends a confirmation link first.
            </p>
            {errors.email && (
              <p role="alert" className="text-xs text-[#9C1F4C] mt-1 font-medium">
                {errors.email}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="prof-phone"
              className="block text-sm font-medium text-[#3A1626] mb-1"
            >
              Phone number
            </label>
            <input
              id="prof-phone"
              type="tel"
              autoComplete="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3.5 py-2.5 min-h-[44px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-[#3A1626] focus:border-[#D13069] focus:outline-none"
            />
            {errors.phone && (
              <p role="alert" className="text-xs text-[#9C1F4C] mt-1 font-medium">
                {errors.phone}
              </p>
            )}
          </div>
        </div>

        <div className="border-t border-[#F5C3D3] pt-5 space-y-4">
          <div>
            <h2 className="font-display text-xl font-bold text-[#3A1626]">
              Home address
            </h2>
            <p className="text-xs text-[#7C5666]">
              Optional, but makes checkout and saving delivery addresses one click faster. Country: Nigeria.
            </p>
          </div>

          {errors.homeAddress && (
            <p role="alert" className="text-xs text-[#9C1F4C] font-medium">
              {errors.homeAddress}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label
                htmlFor="home-street"
                className="block text-sm font-medium text-[#3A1626] mb-1"
              >
                Street address
              </label>
              <input
                id="home-street"
                type="text"
                autoComplete="street-address"
                value={street}
                onChange={(e) => setStreet(e.target.value)}
                placeholder="14 Quarry Road, Ibara"
                className="w-full px-3.5 py-2.5 min-h-[44px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-[#3A1626] focus:border-[#D13069] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="home-landmark"
                className="block text-sm font-medium text-[#3A1626] mb-1"
              >
                Landmark (optional)
              </label>
              <input
                id="home-landmark"
                type="text"
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
                placeholder="Opposite Sacred Heart Hospital"
                className="w-full px-3.5 py-2.5 min-h-[44px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-[#3A1626] focus:border-[#D13069] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="home-city"
                className="block text-sm font-medium text-[#3A1626] mb-1"
              >
                City or town
              </label>
              <input
                id="home-city"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Abeokuta"
                className="w-full px-3.5 py-2.5 min-h-[44px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-[#3A1626] focus:border-[#D13069] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="home-state"
                className="block text-sm font-medium text-[#3A1626] mb-1"
              >
                State
              </label>
              <select
                id="home-state"
                value={state}
                onChange={(e) => setState(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[44px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-[#3A1626] focus:border-[#D13069] focus:outline-none"
              >
                {NIGERIAN_STATES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-6 py-3 min-h-[44px] rounded-lg bg-[#D13069] hover:bg-[#9C1F4C] disabled:opacity-70 text-white font-medium text-sm transition-colors cursor-pointer"
        >
          {saving ? 'Saving…' : 'Save changes'}
        </button>
      </form>
    </AccountShell>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. Addresses Page                                                          */
/* -------------------------------------------------------------------------- */

export const AddressesPage: React.FC<{ onNavigate: (hash: string) => void }> = ({
  onNavigate,
}) => {
  const { user, addOrUpdateAddress, deleteAddress, setDefaultAddress } =
    useAuth();

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [label, setLabel] = useState('');
  const [recipientName, setRecipientName] = useState(user?.fullName ?? '');
  const [recipientPhone, setRecipientPhone] = useState(user?.phone ?? '');
  const [street, setStreet] = useState('');
  const [landmark, setLandmark] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('Ogun');
  const [isDefault, setIsDefault] = useState(false);
  const [useHome, setUseHome] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  if (!user) {
    return (
      <AccountShell
        activeSection="addresses"
        onNavigate={onNavigate}
        title="Delivery Addresses"
      >
        <div />
      </AccountShell>
    );
  }

  const hasHomeAddress = Boolean(
    user.homeAddress?.street && user.homeAddress?.city
  );

  const openNewForm = () => {
    setEditingId(undefined);
    setLabel('');
    setRecipientName(user.fullName);
    setRecipientPhone(user.phone);
    setStreet('');
    setLandmark('');
    setCity('');
    setState('Ogun');
    setIsDefault(user.addresses.length === 0);
    setUseHome(false);
    setErrorMsg('');
    setShowForm(true);
  };

  const openEditForm = (addr: SavedAddress) => {
    setEditingId(addr.id);
    setLabel(addr.label);
    setRecipientName(addr.recipientName);
    setRecipientPhone(addr.recipientPhone);
    setStreet(addr.street);
    setLandmark(addr.landmark);
    setCity(addr.city);
    setState(addr.state);
    setIsDefault(addr.isDefault);
    setUseHome(false);
    setErrorMsg('');
    setShowForm(true);
  };

  const handleToggleUseHome = (checked: boolean) => {
    setUseHome(checked);
    if (checked && user.homeAddress) {
      setStreet(user.homeAddress.street);
      setLandmark(user.homeAddress.landmark);
      setCity(user.homeAddress.city);
      setState(user.homeAddress.state);
      if (!label.trim()) setLabel('Home');
    }
  };

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim()) {
      setErrorMsg('Error: Enter a short label (e.g. Home, Work, Hostel).');
      return;
    }
    if (!recipientName.trim()) {
      setErrorMsg('Error: Enter the recipient name.');
      return;
    }
    if (!recipientPhone.trim() || !isValidNigerianPhone(recipientPhone.trim())) {
      setErrorMsg('Error: Enter a valid Nigerian phone number for the courier.');
      return;
    }
    if (!street.trim() || !city.trim() || !state.trim()) {
      setErrorMsg('Error: Street address, city or town, and state are required.');
      return;
    }

    const res = await addOrUpdateAddress({
      id: editingId,
      label: label.trim(),
      recipientName: recipientName.trim(),
      recipientPhone: recipientPhone.trim(),
      street: street.trim(),
      landmark: landmark.trim(),
      city: city.trim(),
      state,
      isDefault,
    });
    if (!res.ok) {
      setErrorMsg(`Error: ${res.error}`);
      return;
    }
    setErrorMsg('');
    setShowForm(false);
  };

  const handleDelete = async (id: string) => {
    const res = await deleteAddress(id);
    if (!res.ok) {
      setErrorMsg(`Error: ${res.error}`);
    } else {
      setErrorMsg('');
    }
    setConfirmDeleteId(null);
  };

  return (
    <AccountShell
      activeSection="addresses"
      onNavigate={onNavigate}
      title="Delivery Addresses"
      subtitle={`Save up to 10 delivery addresses (${user.addresses.length}/10 used).`}
    >
      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2 p-3 rounded-lg bg-[#FCE7EE] border border-[#9C1F4C]/30 text-sm text-[#9C1F4C] font-medium"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {!showForm && user.addresses.length < 10 && (
        <div>
          <button
            type="button"
            onClick={openNewForm}
            className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-lg bg-[#D13069] hover:bg-[#9C1F4C] text-white text-sm font-medium cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add address</span>
          </button>
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleSaveAddress}
          className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl p-6 space-y-4"
          noValidate
        >
          <h2 className="font-display text-xl font-bold text-[#3A1626]">
            {editingId ? 'Edit delivery address' : 'Add delivery address'}
          </h2>

          <div className="p-3.5 rounded-lg bg-[#FCE7EE]/70 border border-[#F5C3D3]">
            <label className="flex items-start gap-2.5 text-sm text-[#3A1626] cursor-pointer">
              <input
                type="checkbox"
                disabled={!hasHomeAddress}
                checked={useHome}
                onChange={(e) => handleToggleUseHome(e.target.checked)}
                className="mt-0.5 accent-[#D13069] w-4 h-4 shrink-0 disabled:opacity-50"
              />
              <span>
                Use my home address as this delivery address
                {!hasHomeAddress && (
                  <span className="block text-xs text-[#7C5666] mt-0.5">
                    Add your home address in Profile first.{' '}
                    <a
                      href="#/profile"
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate('#/profile');
                      }}
                      className="text-[#D13069] underline"
                    >
                      Go to Profile
                    </a>
                  </span>
                )}
              </span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="addr-label"
                className="block text-sm font-medium text-[#3A1626] mb-1"
              >
                Label
              </label>
              <input
                id="addr-label"
                type="text"
                placeholder="Home, Work, Hostel, Mum's place"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[44px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-[#3A1626] focus:border-[#D13069] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="addr-rec-name"
                className="block text-sm font-medium text-[#3A1626] mb-1"
              >
                Recipient name
              </label>
              <input
                id="addr-rec-name"
                type="text"
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[44px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-[#3A1626] focus:border-[#D13069] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="addr-rec-phone"
                className="block text-sm font-medium text-[#3A1626] mb-1"
              >
                Recipient phone
              </label>
              <input
                id="addr-rec-phone"
                type="tel"
                value={recipientPhone}
                onChange={(e) => setRecipientPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[44px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-[#3A1626] focus:border-[#D13069] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="addr-state"
                className="block text-sm font-medium text-[#3A1626] mb-1"
              >
                State
              </label>
              <select
                id="addr-state"
                value={state}
                onChange={(e) => setState(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[44px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-[#3A1626] focus:border-[#D13069] focus:outline-none"
              >
                {NIGERIAN_STATES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="addr-street"
                className="block text-sm font-medium text-[#3A1626] mb-1"
              >
                Street address
              </label>
              <input
                id="addr-street"
                type="text"
                value={street}
                onChange={(e) => setStreet(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[44px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-[#3A1626] focus:border-[#D13069] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="addr-landmark"
                className="block text-sm font-medium text-[#3A1626] mb-1"
              >
                Landmark (optional)
              </label>
              <input
                id="addr-landmark"
                type="text"
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[44px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-[#3A1626] focus:border-[#D13069] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="addr-city"
                className="block text-sm font-medium text-[#3A1626] mb-1"
              >
                City or town
              </label>
              <input
                id="addr-city"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Abeokuta"
                className="w-full px-3.5 py-2.5 min-h-[44px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-[#3A1626] focus:border-[#D13069] focus:outline-none"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm text-[#3A1626] cursor-pointer">
            <input
              type="checkbox"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
              className="accent-[#D13069] w-4 h-4"
            />
            <span>Set as default</span>
          </label>

          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="submit"
              className="px-5 py-2.5 min-h-[44px] rounded-lg bg-[#D13069] hover:bg-[#9C1F4C] text-white text-sm font-medium cursor-pointer"
            >
              {editingId ? 'Save changes' : 'Add address'}
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-5 py-2.5 min-h-[44px] rounded-lg border border-[#F5C3D3] bg-[#FCE7EE]/50 text-[#3A1626] text-sm font-medium cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {user.addresses.length === 0 && !showForm ? (
        <div className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl p-10 text-center space-y-4">
          <p className="text-base text-[#3A1626]">
            No saved addresses yet. Add one to check out faster.
          </p>
          <button
            type="button"
            onClick={openNewForm}
            className="px-5 py-2.5 min-h-[44px] rounded-lg bg-[#D13069] hover:bg-[#9C1F4C] text-white text-sm font-medium cursor-pointer"
          >
            Add address
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {user.addresses.map((addr) => (
            <div
              key={addr.id}
              className={`bg-[#FFF6F9] rounded-xl p-5 flex flex-col justify-between gap-4 border ${
                addr.isDefault ? 'border-[#D13069]' : 'border-[#F5C3D3]'
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-lg font-bold text-[#3A1626]">
                    {addr.label}
                  </h3>
                  {addr.isDefault && (
                    <span className="text-xs font-semibold text-[#D13069]">
                      Default
                    </span>
                  )}
                </div>
                <p className="text-sm font-medium text-[#3A1626]">
                  {addr.recipientName} · {addr.recipientPhone}
                </p>
                <p className="text-sm text-[#7C5666]">
                  {addr.street}
                  {addr.landmark ? `, ${addr.landmark}` : ''}, {addr.city},{' '}
                  {addr.state}
                </p>
              </div>

              <div className="pt-3 border-t border-[#F5C3D3] flex flex-wrap items-center gap-3 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => openEditForm(addr)}
                  className="text-[#D13069] hover:text-[#9C1F4C] cursor-pointer"
                >
                  Edit
                </button>

                {!addr.isDefault && (
                  <button
                    type="button"
                    onClick={() => setDefaultAddress(addr.id)}
                    className="text-[#3A1626] hover:text-[#D13069] cursor-pointer"
                  >
                    Set as default
                  </button>
                )}

                {confirmDeleteId === addr.id ? (
                  <span className="inline-flex items-center gap-2 ml-auto">
                    <span className="text-[#9C1F4C]">Confirm delete?</span>
                    <button
                      type="button"
                      onClick={() => handleDelete(addr.id)}
                      className="text-[#9C1F4C] underline cursor-pointer"
                    >
                      Yes
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="text-[#7C5666] cursor-pointer"
                    >
                      No
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(addr.id)}
                    className="text-[#9C1F4C] hover:underline ml-auto cursor-pointer"
                  >
                    Delete
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </AccountShell>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. Settings Page                                                           */
/* -------------------------------------------------------------------------- */

export const SettingsPage: React.FC<{ onNavigate: (hash: string) => void }> = ({
  onNavigate,
}) => {
  const {
    user,
    changePassword,
    updateNotifications,
    setDefaultAddress,
    logoutAllDevices,
    deleteAccount,
  } = useAuth();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [pwError, setPwError] = useState('');

  const [orderUpdates, setOrderUpdates] = useState(
    user?.notifications.orderUpdates ?? true
  );
  const [offersAndArrivals, setOffersAndArrivals] = useState(
    user?.notifications.offersAndArrivals ?? false
  );

  const [deletePassword, setDeletePassword] = useState('');
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    if (user) {
      setOrderUpdates(user.notifications.orderUpdates);
      setOffersAndArrivals(user.notifications.offersAndArrivals);
    }
  }, [user]);

  if (!user) {
    return (
      <AccountShell
        activeSection="settings"
        onNavigate={onNavigate}
        title="Settings"
      >
        <div />
      </AccountShell>
    );
  }

  const currentDefaultId =
    user.addresses.find((a) => a.isDefault)?.id ?? user.addresses[0]?.id ?? '';

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword) {
      setPwError('Error: Enter your current password.');
      return;
    }
    if (newPassword.length < 8) {
      setPwError('Error: New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPwError('Error: New passwords do not match.');
      return;
    }
    const res = await changePassword(currentPassword, newPassword);
    if (!res.ok) {
      setPwError(`Error: ${res.error}`);
      return;
    }
    setPwError('');
    setCurrentPassword('');
    setNewPassword('');
    setConfirmNewPassword('');
  };

  const handleDeleteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (deleteConfirmText.trim().toUpperCase() !== 'DELETE') {
      setDeleteError('Error: Type DELETE in the confirmation box to proceed.');
      return;
    }
    const res = await deleteAccount(deletePassword);
    if (!res.ok) {
      setDeleteError(`Error: ${res.error}`);
      return;
    }
    onNavigate('#/');
  };

  return (
    <AccountShell
      activeSection="settings"
      onNavigate={onNavigate}
      title="Settings"
      subtitle="Password, notification choices, and account preferences."
    >
      <form
        onSubmit={handlePasswordSubmit}
        className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl p-6 space-y-4"
        noValidate
      >
        <h2 className="font-display text-xl font-bold text-[#3A1626]">
          Change password
        </h2>

        {pwError && (
          <div
            role="alert"
            className="flex items-start gap-2 p-3 rounded-lg bg-[#FCE7EE] border border-[#9C1F4C]/30 text-sm text-[#9C1F4C] font-medium"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{pwError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label
              htmlFor="set-curr-pw"
              className="block text-sm font-medium text-[#3A1626] mb-1"
            >
              Current password
            </label>
            <input
              id="set-curr-pw"
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 min-h-[44px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-[#3A1626] focus:border-[#D13069] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="set-new-pw"
              className="block text-sm font-medium text-[#3A1626] mb-1"
            >
              New password
            </label>
            <input
              id="set-new-pw"
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 min-h-[44px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-[#3A1626] focus:border-[#D13069] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="set-conf-pw"
              className="block text-sm font-medium text-[#3A1626] mb-1"
            >
              Confirm new password
            </label>
            <input
              id="set-conf-pw"
              type="password"
              autoComplete="new-password"
              value={confirmNewPassword}
              onChange={(e) => setConfirmNewPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 min-h-[44px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-[#3A1626] focus:border-[#D13069] focus:outline-none"
            />
          </div>
        </div>

        <button
          type="submit"
          className="px-5 py-2.5 min-h-[44px] rounded-lg bg-[#D13069] hover:bg-[#9C1F4C] text-white text-sm font-medium cursor-pointer"
        >
          Update password
        </button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl p-6 space-y-4">
          <h2 className="font-display text-xl font-bold text-[#3A1626]">
            Email notifications
          </h2>
          <p className="text-xs text-[#7C5666]">Order receipts always send.</p>

          <label className="flex items-center justify-between gap-3 text-sm text-[#3A1626] cursor-pointer">
            <span>Order status updates</span>
            <input
              type="checkbox"
              checked={orderUpdates}
              onChange={async (e) => {
                const next = e.target.checked;
                setOrderUpdates(next);
                await updateNotifications({
                  orderUpdates: next,
                  offersAndArrivals,
                });
              }}
              className="accent-[#D13069] w-4 h-4"
            />
          </label>

          <label className="flex items-center justify-between gap-3 text-sm text-[#3A1626] cursor-pointer">
            <span>Offers and new arrivals</span>
            <input
              type="checkbox"
              checked={offersAndArrivals}
              onChange={async (e) => {
                const next = e.target.checked;
                setOffersAndArrivals(next);
                await updateNotifications({
                  orderUpdates,
                  offersAndArrivals: next,
                });
              }}
              className="accent-[#D13069] w-4 h-4"
            />
          </label>
        </div>

        <div className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl p-6 space-y-4">
          <h2 className="font-display text-xl font-bold text-[#3A1626]">
            Default delivery address
          </h2>
          {user.addresses.length === 0 ? (
            <p className="text-sm text-[#7C5666]">
              No saved addresses yet.{' '}
              <a
                href="#/addresses"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('#/addresses');
                }}
                className="text-[#D13069] underline"
              >
                Add one in Addresses
              </a>
            </p>
          ) : (
            <div>
              <label
                htmlFor="set-def-addr"
                className="block text-xs text-[#7C5666] mb-1.5"
              >
                Preselected at checkout
              </label>
              <select
                id="set-def-addr"
                value={currentDefaultId}
                onChange={(e) => setDefaultAddress(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[44px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-[#3A1626] focus:border-[#D13069] focus:outline-none"
              >
                {user.addresses.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label} — {a.street}, {a.city}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="pt-2 border-t border-[#F5C3D3]">
            <button
              type="button"
              onClick={async () => {
                await logoutAllDevices();
                onNavigate('#/login');
              }}
              className="text-sm font-medium text-[#D13069] hover:text-[#9C1F4C] cursor-pointer"
            >
              Log out of all devices
            </button>
          </div>
        </div>
      </div>

      <form
        onSubmit={handleDeleteSubmit}
        className="bg-[#FFF6F9] border border-[#9C1F4C]/35 rounded-xl p-6 space-y-4"
        noValidate
      >
        <div className="space-y-1">
          <h2 className="font-display text-xl font-bold text-[#9C1F4C]">
            Delete account
          </h2>
          <p className="text-xs text-[#7C5666]">
            Removes your account and saved addresses. Past order records needed for accounting are kept without personal details.
          </p>
        </div>

        {deleteError && (
          <div
            role="alert"
            className="flex items-start gap-2 p-3 rounded-lg bg-[#FCE7EE] border border-[#9C1F4C]/30 text-sm text-[#9C1F4C] font-medium"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{deleteError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="del-pw"
              className="block text-sm font-medium text-[#3A1626] mb-1"
            >
              Current password
            </label>
            <input
              id="del-pw"
              type="password"
              autoComplete="current-password"
              value={deletePassword}
              onChange={(e) => setDeletePassword(e.target.value)}
              className="w-full px-3.5 py-2.5 min-h-[44px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-[#3A1626] focus:border-[#D13069] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="del-confirm"
              className="block text-sm font-medium text-[#3A1626] mb-1"
            >
              Type DELETE to confirm
            </label>
            <input
              id="del-confirm"
              type="text"
              placeholder="DELETE"
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              className="w-full px-3.5 py-2.5 min-h-[44px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-[#3A1626] focus:border-[#D13069] focus:outline-none"
            />
          </div>
        </div>

        <button
          type="submit"
          className="px-5 py-2.5 min-h-[44px] rounded-lg bg-[#9C1F4C] hover:bg-[#3A1626] text-white text-sm font-medium cursor-pointer"
        >
          Delete account
        </button>
      </form>
    </AccountShell>
  );
};
