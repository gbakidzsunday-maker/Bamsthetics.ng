import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { CONFIG, apiFetch } from '../data/store';
import { BrandMonogram } from './BrandMark';

interface FooterProps {
  onNavigate: (hash: string) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  const { user, showToast } = useAuth();
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [subscribing, setSubscribing] = useState(false);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    setSubscribing(true);
    const res = await apiFetch<{ subscribed: boolean }>('/newsletter', {
      method: 'POST',
      body: JSON.stringify({ email: newsletterEmail.trim() }),
    });
    setSubscribing(false);
    if (!res.ok) {
      showToast(res.error ?? 'Enter a valid email address');
      return;
    }
    setNewsletterEmail('');
    showToast('Subscribed to Bamsthetics.ng updates');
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

        {/* Compact Newsletter Signup */}
        <form
          onSubmit={handleSubscribe}
          className="w-full max-w-[420px] flex flex-col sm:flex-row gap-2"
        >
          <label htmlFor="footer-newsletter" className="sr-only">
            Email for new arrivals and restock alerts
          </label>
          <input
            id="footer-newsletter"
            type="email"
            value={newsletterEmail}
            onChange={(e) => setNewsletterEmail(e.target.value)}
            placeholder="Email for restocks & new arrivals"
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
          <p>Payments processed securely with Paystack (NGN)</p>
        </div>
      </div>
    </footer>
  );
};
