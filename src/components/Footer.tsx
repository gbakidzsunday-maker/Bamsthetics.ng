import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { CONFIG, apiFetch } from '../data/store';
import { BrandMonogram } from './BrandMark';

interface FooterProps {
  onNavigate: (hash: string) => void;
  onOpenCookieSettings?: () => void;
}

export const Footer: React.FC<FooterProps> = ({
  onNavigate,
  onOpenCookieSettings,
}) => {
  const { user, categories } = useAuth();
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [subscribing, setSubscribing] = useState(false);
  const [subscribedMsg, setSubscribedMsg] = useState('');
  const [welcomeCode, setWelcomeCode] = useState('');
  const [newsletterError, setNewsletterError] = useState('');

  const visibleCategories = categories.filter(
    (c) =>
      c.visible !== false &&
      ((c.productCount ?? 0) > 0 || Boolean(c.showWhenEmpty))
  );

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    setNewsletterError('');
    if (!newsletterEmail.trim()) {
      setNewsletterError('Enter a valid email address.');
      return;
    }
    setSubscribing(true);
    const res = await apiFetch<{
      subscribed: boolean;
      message?: string;
      welcomeCode?: string;
    }>('/newsletter', {
      method: 'POST',
      body: JSON.stringify({ email: newsletterEmail.trim() }),
    });
    setSubscribing(false);
    if (!res.ok) {
      setNewsletterError(res.error ?? 'Enter a valid email address.');
      return;
    }
    setNewsletterEmail('');
    setSubscribedMsg(res.data?.message || "You're on the list.");
    setWelcomeCode(res.data?.welcomeCode || 'WELCOME10');
  };

  return (
    <footer className="border-t border-[#F5C3D3] bg-[#FCE7EE] py-12 lg:py-16">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col items-center text-center space-y-7">
        {/* Centred Logo & Tagline */}
        <div className="flex flex-col items-center space-y-2">
          <div className="flex justify-center">
            <BrandMonogram size="md" showTagline />
          </div>
          <p className="text-sm text-[#7C5666] pt-1">
            {CONFIG.location}
          </p>
        </div>

        {/* 1-Line Newsletter Signup */}
        <div className="w-full max-w-[440px] space-y-2">
          {subscribedMsg ? (
            <div className="px-4 py-3 rounded-2xl bg-[#FFF6F9] border border-[#D13069] text-sm text-[#3A1626]">
              <span className="font-semibold text-[#D13069]">{subscribedMsg}</span>{' '}
              {welcomeCode && (
                <span>
                  Use code <strong className="text-[#9C1F4C]">{welcomeCode}</strong> for 10% off your first order.
                </span>
              )}
            </div>
          ) : (
            <form
              onSubmit={handleSubscribe}
              className="flex flex-col sm:flex-row gap-2"
              noValidate
            >
              <label htmlFor="footer-newsletter" className="sr-only">
                Email address
              </label>
              <input
                id="footer-newsletter"
                type="email"
                value={newsletterEmail}
                onChange={(e) => {
                  setNewsletterEmail(e.target.value);
                  if (newsletterError) setNewsletterError('');
                }}
                placeholder="Email address"
                className="flex-1 px-4 py-2.5 min-h-[42px] rounded-full bg-[#FFF6F9] border border-[#F5C3D3] text-sm text-[#3A1626] focus:border-[#D13069] focus:outline-none"
              />
              <button
                type="submit"
                disabled={subscribing}
                className="px-5 py-2.5 min-h-[42px] rounded-full bg-[#D13069] hover:bg-[#9C1F4C] text-white text-sm font-medium whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                {subscribing ? 'Joining…' : 'Subscribe'}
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

        {/* Category Links */}
        {visibleCategories.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-[#7C5666]">
            {visibleCategories.map((cat) => (
              <a
                key={cat.slug}
                href={`#/category/${cat.slug}`}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(`#/category/${cat.slug}`);
                }}
                className="hover:text-[#D13069] hover:underline transition-colors"
              >
                {cat.name}
              </a>
            ))}
          </div>
        )}

        {/* Footer Links (never links to /admin) */}
        <nav
          aria-label="Footer navigation"
          className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2.5 text-sm font-medium text-[#3A1626]"
        >
          <a
            href="#/shop"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('#/shop');
            }}
            className="hover:text-[#D13069] hover:underline transition-colors"
          >
            Shop
          </a>
          <a
            href="#/about"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('#/about');
            }}
            className="hover:text-[#D13069] hover:underline transition-colors"
          >
            About
          </a>
          <a
            href="#/delivery"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('#/delivery');
            }}
            className="hover:text-[#D13069] hover:underline transition-colors"
          >
            Delivery
          </a>
          <a
            href="#/contact"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('#/contact');
            }}
            className="hover:text-[#D13069] hover:underline transition-colors"
          >
            Contact
          </a>
          <a
            href="#/complaints"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('#/complaints');
            }}
            className="hover:text-[#D13069] hover:underline transition-colors"
          >
            Help and complaints
          </a>
          <a
            href={user ? '#/account' : '#/login'}
            onClick={(e) => {
              e.preventDefault();
              onNavigate(user ? '#/account' : '#/login');
            }}
            className="hover:text-[#D13069] hover:underline transition-colors"
          >
            {user ? 'My account' : 'Log in'}
          </a>
          <a
            href={CONFIG.instagramUrl}
            target="_blank"
            rel="noreferrer"
            className="text-[#D13069] hover:text-[#9C1F4C] hover:underline transition-colors"
          >
            Instagram
          </a>
          <a
            href="#/terms"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('#/terms');
            }}
            className="hover:text-[#D13069] hover:underline transition-colors"
          >
            Terms
          </a>
          <a
            href="#/privacy"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('#/privacy');
            }}
            className="hover:text-[#D13069] hover:underline transition-colors"
          >
            Privacy
          </a>
          <button
            type="button"
            onClick={() => onOpenCookieSettings?.()}
            className="hover:text-[#D13069] hover:underline transition-colors cursor-pointer"
          >
            Cookie settings
          </button>
          <a
            href={CONFIG.whatsappUrl}
            target="_blank"
            rel="noreferrer"
            className="hover:text-[#D13069] hover:underline transition-colors"
          >
            WhatsApp
          </a>
        </nav>

        <div className="border-t border-[#F5C3D3] w-full pt-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#7C5666]">
          <p>
            © {new Date().getFullYear()} Bamsthetics.ng · Pretty things for pretty lives
          </p>
          <p>Payments processed securely with Flutterwave (NGN)</p>
        </div>
      </div>
    </footer>
  );
};
