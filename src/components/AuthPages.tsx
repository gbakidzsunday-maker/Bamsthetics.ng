import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, isValidNigerianPhone } from '../data/store';
import { BrandMonogram } from './BrandMark';

interface AuthPageProps {
  onNavigate: (hash: string) => void;
}

const AuthShell: React.FC<{
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}> = ({ title, subtitle, children }) => (
  <div className="min-h-[calc(100vh-14rem)] flex flex-col items-center justify-center px-4 py-12">
    <div className="mb-6">
      <BrandMonogram size="md" />
    </div>
    <div className="w-full max-w-[420px] bg-[#FFF6F9] border border-[#F5C3D3] rounded-2xl p-6 sm:p-8 space-y-6">
      <div className="space-y-1">
        <h1 className="font-display text-3xl font-bold text-[#3A1626]">{title}</h1>
        {subtitle && <p className="text-sm text-[#7C5666]">{subtitle}</p>}
      </div>
      {children}
    </div>
  </div>
);

/* -------------------------------------------------------------------------- */
/* Register Page                                                              */
/* -------------------------------------------------------------------------- */

export const RegisterView: React.FC<AuthPageProps> = ({ onNavigate }) => {
  const { registerAccount, guestPrefill, returnToHash } = useAuth();

  const [fullName, setFullName] = useState(guestPrefill?.fullName ?? '');
  const [email, setEmail] = useState(guestPrefill?.email ?? '');
  const [phone, setPhone] = useState(guestPrefill?.phone ?? '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptedPolicy, setAcceptedPolicy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};

    if (!fullName.trim()) {
      errs.fullName = 'Enter your full name';
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errs.email = 'Enter a valid email address';
    }
    if (!phone.trim() || !isValidNigerianPhone(phone.trim())) {
      errs.phone = 'Enter an 11-digit Nigerian number starting with 0, or +234 format';
    }
    if (password.length < 8) {
      errs.password = 'Password must be at least 8 characters';
    }
    if (confirmPassword !== password) {
      errs.confirmPassword = 'Passwords do not match';
    }
    if (!acceptedPolicy) {
      errs.policy = 'Please accept the delivery and returns policy to continue';
    }

    setFieldErrors(errs);
    setFormError('');
    if (Object.keys(errs).length > 0) return;

    setSubmitting(true);
    const res = await registerAccount({
      fullName,
      email,
      phone,
      password,
    });
    setSubmitting(false);

    if (!res.ok) {
      setFormError(res.error ?? 'Unable to create account.');
      return;
    }

    const dest =
      returnToHash && returnToHash !== '#/login' && returnToHash !== '#/register'
        ? returnToHash
        : '#/account';
    onNavigate(dest);
  };

  return (
    <AuthShell
      title="Create account"
      subtitle="Save your delivery details and keep track of your orders."
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {formError && (
          <div
            role="alert"
            className="flex items-start gap-2 p-3 rounded-lg bg-[#FCE7EE] border border-[#9C1F4C]/30 text-sm text-[#9C1F4C] font-medium"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>Error: {formError}</span>
          </div>
        )}

        <div>
          <label
            htmlFor="reg-name"
            className="block text-sm font-medium text-[#3A1626] mb-1"
          >
            Full name
          </label>
          <input
            id="reg-name"
            type="text"
            autoComplete="name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full px-3.5 py-2.5 min-h-[44px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-[#3A1626] focus:border-[#D13069] focus:outline-none"
          />
          {fieldErrors.fullName && (
            <p role="alert" className="text-xs text-[#9C1F4C] mt-1 font-medium">
              {fieldErrors.fullName}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="reg-email"
            className="block text-sm font-medium text-[#3A1626] mb-1"
          >
            Email
          </label>
          <input
            id="reg-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-3.5 py-2.5 min-h-[44px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-[#3A1626] focus:border-[#D13069] focus:outline-none"
          />
          {fieldErrors.email && (
            <p role="alert" className="text-xs text-[#9C1F4C] mt-1 font-medium">
              {fieldErrors.email}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="reg-phone"
            className="block text-sm font-medium text-[#3A1626] mb-1"
          >
            Phone number
          </label>
          <input
            id="reg-phone"
            type="tel"
            autoComplete="tel"
            placeholder="0803 123 4567"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full px-3.5 py-2.5 min-h-[44px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-[#3A1626] focus:border-[#D13069] focus:outline-none"
          />
          {fieldErrors.phone && (
            <p role="alert" className="text-xs text-[#9C1F4C] mt-1 font-medium">
              {fieldErrors.phone}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="reg-password"
            className="block text-sm font-medium text-[#3A1626] mb-1"
          >
            Password
          </label>
          <div className="relative">
            <input
              id="reg-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full pl-3.5 pr-11 py-2.5 min-h-[44px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-[#3A1626] focus:border-[#D13069] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-[#7C5666] hover:text-[#D13069] cursor-pointer"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          <p className="text-xs text-[#7C5666] mt-1">At least 8 characters</p>
          {fieldErrors.password && (
            <p role="alert" className="text-xs text-[#9C1F4C] mt-1 font-medium">
              {fieldErrors.password}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="reg-confirm"
            className="block text-sm font-medium text-[#3A1626] mb-1"
          >
            Confirm password
          </label>
          <input
            id="reg-confirm"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="w-full px-3.5 py-2.5 min-h-[44px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-[#3A1626] focus:border-[#D13069] focus:outline-none"
          />
          {fieldErrors.confirmPassword && (
            <p role="alert" className="text-xs text-[#9C1F4C] mt-1 font-medium">
              {fieldErrors.confirmPassword}
            </p>
          )}
        </div>

        <div>
          <label className="flex items-start gap-2.5 text-sm text-[#3A1626] cursor-pointer">
            <input
              type="checkbox"
              checked={acceptedPolicy}
              onChange={(e) => setAcceptedPolicy(e.target.checked)}
              className="mt-1 accent-[#D13069] w-4 h-4 shrink-0"
            />
            <span>
              I accept the{' '}
              <a
                href="#/delivery"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('#/delivery');
                }}
                className="text-[#D13069] hover:text-[#9C1F4C] underline"
              >
                delivery and returns policy
              </a>
              .
            </span>
          </label>
          {fieldErrors.policy && (
            <p role="alert" className="text-xs text-[#9C1F4C] mt-1 font-medium">
              {fieldErrors.policy}
            </p>
          )}
        </div>

        <p className="text-xs text-[#7C5666] leading-relaxed">
          By continuing you agree to our{' '}
          <a
            href="#/terms"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('#/terms');
            }}
            className="text-[#D13069] hover:text-[#9C1F4C] underline"
          >
            Terms
          </a>{' '}
          and{' '}
          <a
            href="#/privacy"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('#/privacy');
            }}
            className="text-[#D13069] hover:text-[#9C1F4C] underline"
          >
            Privacy policy
          </a>
          .
        </p>

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-3 min-h-[48px] rounded-lg bg-[#D13069] hover:bg-[#9C1F4C] disabled:opacity-70 text-white font-medium text-base transition-colors cursor-pointer"
        >
          {submitting ? 'Creating account…' : 'Create account'}
        </button>

        <p className="text-sm text-center text-[#7C5666] pt-1">
          Already have an account?{' '}
          <a
            href="#/login"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('#/login');
            }}
            className="text-[#D13069] hover:text-[#9C1F4C] font-medium"
          >
            Log in
          </a>
        </p>
      </form>
    </AuthShell>
  );
};

/* -------------------------------------------------------------------------- */
/* Login Page                                                                 */
/* -------------------------------------------------------------------------- */

export const LoginView: React.FC<AuthPageProps> = ({ onNavigate }) => {
  const {
    loginAccount,
    returnToHash,
    sessionExpiredNotice,
    clearSessionExpiredNotice,
  } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [emailError, setEmailError] = useState('');
  const [formError, setFormError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    clearSessionExpiredNotice?.();

    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setEmailError('Enter a valid email address');
      return;
    }
    setEmailError('');

    if (!password) {
      setFormError('Email or password is incorrect');
      return;
    }

    setSubmitting(true);
    const res = await loginAccount(email, password);
    setSubmitting(false);

    if (!res.ok) {
      setFormError(res.error ?? 'Email or password is incorrect');
      return;
    }

    const dest =
      returnToHash && returnToHash !== '#/login' && returnToHash !== '#/register'
        ? returnToHash
        : '#/account';
    onNavigate(dest);
  };

  return (
    <AuthShell title="Log in" subtitle="Welcome back to Bamsthetics.ng.">
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {sessionExpiredNotice && !formError && (
          <div
            role="status"
            className="flex items-start gap-2 p-3 rounded-lg bg-[#FCE7EE] border border-[#D13069]/30 text-sm text-[#9C1F4C] font-medium"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>Your session ended. Log in again.</span>
          </div>
        )}
        {formError && (
          <div
            role="alert"
            className="flex items-start gap-2 p-3 rounded-lg bg-[#FCE7EE] border border-[#9C1F4C]/30 text-sm text-[#9C1F4C] font-medium"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>Error: {formError}</span>
          </div>
        )}

        <div>
          <label
            htmlFor="login-email"
            className="block text-sm font-medium text-[#3A1626] mb-1"
          >
            Email
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-3.5 py-2.5 min-h-[44px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-[#3A1626] focus:border-[#D13069] focus:outline-none"
          />
          {emailError && (
            <p role="alert" className="text-xs text-[#9C1F4C] mt-1 font-medium">
              {emailError}
            </p>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label
              htmlFor="login-password"
              className="block text-sm font-medium text-[#3A1626]"
            >
              Password
            </label>
            <a
              href="#/forgot-password"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('#/forgot-password');
              }}
              className="text-xs text-[#D13069] hover:text-[#9C1F4C] font-medium"
            >
              Forgot password?
            </a>
          </div>
          <div className="relative">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full pl-3.5 pr-11 py-2.5 min-h-[44px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-[#3A1626] focus:border-[#D13069] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-[#7C5666] hover:text-[#D13069] cursor-pointer"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-3 min-h-[48px] rounded-lg bg-[#D13069] hover:bg-[#9C1F4C] disabled:opacity-70 text-white font-medium text-base transition-colors cursor-pointer"
        >
          {submitting ? 'Logging in…' : 'Log in'}
        </button>

        <p className="text-sm text-center text-[#7C5666] pt-1">
          New here?{' '}
          <a
            href="#/register"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('#/register');
            }}
            className="text-[#D13069] hover:text-[#9C1F4C] font-medium"
          >
            Create an account
          </a>
        </p>
      </form>
    </AuthShell>
  );
};

/* -------------------------------------------------------------------------- */
/* Forgot Password & Reset Password Pages                                     */
/* -------------------------------------------------------------------------- */

export const ForgotPasswordView: React.FC<AuthPageProps> = ({ onNavigate }) => {
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sentMessage, setSentMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setEmailError('Enter a valid email address');
      return;
    }
    setEmailError('');
    setSubmitting(true);
    const res = await apiFetch<{ message: string }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email: email.trim() }),
    });
    setSubmitting(false);
    setSentMessage(
      res.data?.message ||
        'If an account exists for that email address, we have sent a password reset link.'
    );
  };

  return (
    <AuthShell
      title="Forgot password"
      subtitle="Enter your email address and we will send you a reset link."
    >
      {sentMessage ? (
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 p-4 rounded-xl bg-[#FCE7EE] border border-[#F5C3D3] text-sm text-[#3A1626]">
            <CheckCircle2 className="w-5 h-5 text-[#D13069] shrink-0 mt-0.5" aria-hidden="true" />
            <p>{sentMessage}</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('#/login')}
            className="w-full py-3 min-h-[44px] rounded-lg bg-[#D13069] hover:bg-[#9C1F4C] text-white font-medium text-sm cursor-pointer"
          >
            Back to Log in
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label
              htmlFor="fp-email"
              className="block text-sm font-medium text-[#3A1626] mb-1"
            >
              Email
            </label>
            <input
              id="fp-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 min-h-[44px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-[#3A1626] focus:border-[#D13069] focus:outline-none"
            />
            {emailError && (
              <p role="alert" className="text-xs text-[#9C1F4C] mt-1 font-medium">
                {emailError}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 min-h-[48px] rounded-lg bg-[#D13069] hover:bg-[#9C1F4C] disabled:opacity-70 text-white font-medium text-base cursor-pointer"
          >
            {submitting ? 'Sending…' : 'Send reset link'}
          </button>

          <p className="text-sm text-center text-[#7C5666]">
            Remembered it?{' '}
            <a
              href="#/login"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('#/login');
              }}
              className="text-[#D13069] hover:text-[#9C1F4C] font-medium"
            >
              Log in
            </a>
          </p>
        </form>
      )}
    </AuthShell>
  );
};

export const ResetPasswordView: React.FC<
  AuthPageProps & { initialToken?: string }
> = ({ initialToken, onNavigate }) => {
  const [token, setToken] = useState(initialToken ?? '');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token.trim()) {
      setErrorMsg('Error: Enter the reset token from your email.');
      return;
    }
    if (newPassword.length < 8) {
      setErrorMsg('Error: Password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('Error: Passwords do not match.');
      return;
    }

    const res = await apiFetch('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token: token.trim(), newPassword }),
    });
    if (!res.ok) {
      setErrorMsg(`Error: ${res.error ?? 'Reset failed'}`);
      return;
    }
    setErrorMsg('');
    setDone(true);
  };

  return (
    <AuthShell
      title="Reset password"
      subtitle="Choose a new password for your account."
    >
      {done ? (
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 p-4 rounded-xl bg-[#FCE7EE] border border-[#F5C3D3] text-sm text-[#3A1626]">
            <CheckCircle2 className="w-5 h-5 text-[#D13069] shrink-0 mt-0.5" aria-hidden="true" />
            <p>Your password has been updated. Please log in with your new password.</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('#/login')}
            className="w-full py-3 min-h-[44px] rounded-lg bg-[#D13069] hover:bg-[#9C1F4C] text-white font-medium text-sm cursor-pointer"
          >
            Go to Log in
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2 p-3 rounded-lg bg-[#FCE7EE] border border-[#9C1F4C]/30 text-sm text-[#9C1F4C] font-medium"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="rp-token"
              className="block text-sm font-medium text-[#3A1626] mb-1"
            >
              Reset token
            </label>
            <input
              id="rp-token"
              type="text"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              className="w-full px-3.5 py-2.5 min-h-[44px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-[#3A1626] focus:border-[#D13069] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="rp-pw"
              className="block text-sm font-medium text-[#3A1626] mb-1"
            >
              New password
            </label>
            <input
              id="rp-pw"
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 min-h-[44px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-[#3A1626] focus:border-[#D13069] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="rp-pw2"
              className="block text-sm font-medium text-[#3A1626] mb-1"
            >
              Confirm new password
            </label>
            <input
              id="rp-pw2"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 min-h-[44px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-[#3A1626] focus:border-[#D13069] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            className="w-full py-3 min-h-[48px] rounded-lg bg-[#D13069] hover:bg-[#9C1F4C] text-white font-medium text-base cursor-pointer"
          >
            Set new password
          </button>
        </form>
      )}
    </AuthShell>
  );
};

/* -------------------------------------------------------------------------- */
/* Confirm Email View                                                         */
/* -------------------------------------------------------------------------- */

export const ConfirmEmailView: React.FC<
  AuthPageProps & { initialToken?: string }
> = ({ initialToken, onNavigate }) => {
  const token = initialToken ?? '';
  const { refreshUser } = useAuth();
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('Confirming your email address…');

  useEffect(() => {
    if (!token) {
      setStatus('error');
      setMessage('Confirmation link is missing or incomplete.');
      return;
    }
    let active = true;
    void apiFetch<{ ok: boolean; message?: string }>('/auth/confirm-email', {
      method: 'POST',
      body: JSON.stringify({ token }),
    }).then((res) => {
      if (!active) return;
      if (res.ok) {
        setStatus('success');
        setMessage(res.data?.message || 'Email confirmed! You can continue shopping.');
        void refreshUser();
      } else {
        setStatus('error');
        setMessage(res.error || 'This confirmation link is invalid or has expired.');
      }
    });
    return () => {
      active = false;
    };
  }, [token, refreshUser]);

  return (
    <AuthShell
      title="Email confirmation"
      subtitle="Verifying your Bamsthetics.ng account email."
    >
      <div className="space-y-4">
        {status === 'loading' && (
          <p className="text-sm text-[#7C5666]">{message}</p>
        )}
        {status === 'success' && (
          <div className="flex items-start gap-2.5 p-4 rounded-xl bg-[#FCE7EE] border border-[#F5C3D3] text-sm text-[#3A1626]">
            <CheckCircle2
              className="w-5 h-5 text-[#D13069] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <p>{message}</p>
          </div>
        )}
        {status === 'error' && (
          <div
            role="alert"
            className="flex items-start gap-2.5 p-4 rounded-xl bg-[#FCE7EE] border border-[#9C1F4C]/30 text-sm text-[#9C1F4C] font-medium"
          >
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
            <p>{message}</p>
          </div>
        )}
        <button
          type="button"
          onClick={() => onNavigate('#/shop')}
          className="w-full py-3 min-h-[44px] rounded-lg bg-[#D13069] hover:bg-[#9C1F4C] text-white font-medium text-sm cursor-pointer"
        >
          Continue to shop
        </button>
      </div>
    </AuthShell>
  );
};
