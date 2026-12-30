import React, { useEffect, useState } from 'react';
import { ArrowRight, Cookie, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { CONFIG } from '../data/store';
import {
  getCookieConsent,
  initAnalyticsIfConsented,
  setCookieConsent,
} from '../data/analytics';

interface LegalPageProps {
  onNavigate: (hash: string) => void;
}

/* -------------------------------------------------------------------------- */
/* Terms of Use View                                                          */
/* -------------------------------------------------------------------------- */

export const TermsView: React.FC<LegalPageProps> = ({ onNavigate }) => {
  const { storeSettings } = useAuth();
  const lastUpdated = storeSettings?.legalLastUpdated || CONFIG.legalLastUpdated;
  const returnDays = storeSettings?.returnWindowDays ?? CONFIG.returnWindowDays;
  const faultHours = storeSettings?.faultReportHours ?? CONFIG.faultReportHours;
  const refundDays = storeSettings?.refundApprovalDays ?? CONFIG.refundApprovalDays;
  const nonReturnable =
    storeSettings?.nonReturnableItems || CONFIG.nonReturnableItems;
  const refundFeePolicy =
    storeSettings?.refundProcessingFee || CONFIG.refundProcessingFee;
  const contactEmail = storeSettings?.contactEmail || CONFIG.contactEmail;
  const feePct = (
    (storeSettings?.paystackFeePercent ?? CONFIG.paystackFeeRate) * 100
  ).toFixed(1);
  const feeFlat = storeSettings?.paystackFeeFlat ?? CONFIG.paystackFlatFeeNaira;
  const feeWaiver =
    storeSettings?.paystackFeeFlatWaivedBelow ??
    CONFIG.paystackFlatWaiverThresholdNaira;
  const feeCap = storeSettings?.paystackFeeCap ?? CONFIG.paystackFeeCapNaira;

  return (
    <div className="max-w-[820px] mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 space-y-8">
      <header className="space-y-2 border-b border-[#F5C3D3] pb-6">
        <p className="text-xs text-[#7C5666]">
          Last updated: {lastUpdated} · Abeokuta, Ogun State
        </p>
        <h1 className="font-display text-3xl sm:text-5xl font-bold text-[#3A1626]">
          Terms of use
        </h1>
        <p className="text-sm sm:text-base text-[#7C5666]">
          Plain-language terms for browsing and placing orders with Bamsthetics.ng.
        </p>
      </header>

      <div className="space-y-6 text-sm sm:text-base text-[#3A1626] leading-relaxed">
        <section className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-2xl p-6 space-y-2">
          <h2 className="font-display text-xl font-bold text-[#9C1F4C]">
            1. Who can order
          </h2>
          <p>
            You may place an order as a guest or with a Bamsthetics.ng customer account. By placing an order, you confirm that you are at least 18 years old (or ordering with a parent or guardian’s permission) and that the name, Nigerian phone number, and delivery details you provide are accurate.
          </p>
        </section>

        <section className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-2xl p-6 space-y-2">
          <h2 className="font-display text-xl font-bold text-[#9C1F4C]">
            2. Prices, availability & order acceptance
          </h2>
          <p>
            All prices are shown in Nigerian Naira (₦). Stock is updated in real time and temporarily held for 15 minutes when you begin checkout. An order is accepted once payment succeeds through Flutterwave and you receive your order reference. If an item sells out unexpectedly before packing, we will notify you immediately and issue a full refund or offer an exchange.
          </p>
        </section>

        <section className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-2xl p-6 space-y-2">
          <h2 className="font-display text-xl font-bold text-[#9C1F4C]">
            3. Flutterwave payment & processing fee
          </h2>
          <p>
            Online payments are processed exclusively through Flutterwave (Card, Bank Transfer, and USSD).{' '}
            {storeSettings?.customerPaysFee === false
              ? 'Processing fees are covered by the store.'
              : `Customers pay Flutterwave’s local processing fee (${feePct}% + ₦${feeFlat}, waived flat fee under ₦${feeWaiver.toLocaleString('en-NG')}, capped at ₦${feeCap.toLocaleString('en-NG')}), shown as its own line before you pay.`}
          </p>
        </section>

        <section className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-2xl p-6 space-y-2">
          <h2 className="font-display text-xl font-bold text-[#9C1F4C]">
            4. Delivery, cancellations & returns
          </h2>
          <p>
            Same-day dispatch applies to orders confirmed before 2:00 PM WAT (Mon–Sat). You may request a cancellation before your order is marked Shipped or Ready for pickup. Faulty or incorrect items must be reported within {faultHours} hours of delivery with photos; unused items in original packaging may be requested for return within {returnDays} days.
          </p>
          <p className="text-xs sm:text-sm text-[#7C5666]">
            <strong>Non-returnable items:</strong> {nonReturnable}.{' '}
            <strong>Refunds:</strong> {refundFeePolicy} Approved refunds are sent back via Flutterwave within {refundDays} business days.{' '}
            <a
              href="#/delivery"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('#/delivery');
              }}
              className="text-[#D13069] underline font-medium"
            >
              Read full delivery & returns details
            </a>
            .
          </p>
        </section>

        <section className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-2xl p-6 space-y-2">
          <h2 className="font-display text-xl font-bold text-[#9C1F4C]">
            5. Complaints & limits of responsibility
          </h2>
          <p>
            If something goes wrong with an order or delivery, open a request on our{' '}
            <a
              href="#/complaints"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('#/complaints');
              }}
              className="text-[#D13069] underline font-medium"
            >
              Help & complaints page
            </a>
            . Our maximum liability for any order is limited to the total amount paid for that order. We are not liable for delays caused by third-party couriers, weather, or incomplete delivery details.
          </p>
        </section>

        <section className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-2xl p-6 space-y-2">
          <h2 className="font-display text-xl font-bold text-[#9C1F4C]">
            6. Contact us
          </h2>
          <p>
            Questions about these terms? Email{' '}
            <a href={`mailto:${contactEmail}`} className="text-[#D13069] underline">
              {contactEmail}
            </a>{' '}
            or visit us in Abeokuta, Ogun State ({CONFIG.replyHours}).
          </p>
        </section>
      </div>

      <div>
        <button
          type="button"
          onClick={() => onNavigate('#/shop')}
          className="inline-flex items-center gap-2 px-6 py-3 min-h-[44px] rounded-full bg-[#D13069] hover:bg-[#9C1F4C] text-white text-sm font-medium cursor-pointer"
        >
          <span>Return to shop</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Privacy Policy View (NDPA 2023)                                            */
/* -------------------------------------------------------------------------- */

export const PrivacyView: React.FC<LegalPageProps> = ({ onNavigate }) => {
  const { storeSettings } = useAuth();
  const lastUpdated = storeSettings?.legalLastUpdated || CONFIG.legalLastUpdated;
  const contactEmail = storeSettings?.contactEmail || CONFIG.contactEmail;

  return (
    <div className="max-w-[820px] mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 space-y-8">
      <header className="space-y-2 border-b border-[#F5C3D3] pb-6">
        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9C1F4C]">
          <ShieldCheck className="w-4 h-4 text-[#D13069]" aria-hidden="true" />
          <span>Nigeria Data Protection Act 2023 Notice</span>
        </div>
        <h1 className="font-display text-3xl sm:text-5xl font-bold text-[#3A1626]">
          Privacy policy
        </h1>
        <p className="text-xs sm:text-sm text-[#7C5666]">
          Last updated: {lastUpdated} · Bamsthetics.ng (Abeokuta, Ogun State)
        </p>
      </header>

      <div className="space-y-6 text-sm sm:text-base text-[#3A1626] leading-relaxed">
        <section className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-2xl p-6 space-y-2">
          <h2 className="font-display text-xl font-bold text-[#9C1F4C]">
            1. What information we collect
          </h2>
          <p>
            When you shop or create an account, we collect your name, email address, Nigerian phone number, delivery addresses, order and Flutterwave payment references (never your raw card number or PIN), newsletter preferences, and any photos or notes you upload in a product review or complaint.
          </p>
        </section>

        <section className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-2xl p-6 space-y-2">
          <h2 className="font-display text-xl font-bold text-[#9C1F4C]">
            2. Why we collect it
          </h2>
          <p>
            We use your information strictly to process and verify Flutterwave payments, pack and deliver your orders, send order status emails, respond to help requests, save your wishlist and addresses if you choose to register, and (only if you accept cookies) measure store traffic.
          </p>
        </section>

        <section className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-2xl p-6 space-y-2">
          <h2 className="font-display text-xl font-bold text-[#9C1F4C]">
            3. Who helps process your data
          </h2>
          <p>
            We share only the minimum details needed with trusted providers: <strong>Flutterwave</strong> (to process payments securely), our <strong>hosting and email providers</strong> (to run the website and send receipts), <strong>local couriers</strong> (your recipient name, phone, and address to deliver packages), and <strong>Google Analytics / Meta Pixel</strong> only when you opt in via our cookie banner. Analytics events never include your name, email, phone, or street address.
          </p>
        </section>

        <section className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-2xl p-6 space-y-2">
          <h2 className="font-display text-xl font-bold text-[#9C1F4C]">
            4. How long we keep records
          </h2>
          <p>
            Account details remain active until you delete your account in{' '}
            <a
              href="#/settings"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('#/settings');
              }}
              className="text-[#D13069] underline"
            >
              Account Settings
            </a>
            . When you delete your account, your personal profile and addresses are removed immediately and past financial order rows are redacted for accounting compliance.
          </p>
        </section>

        <section className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-2xl p-6 space-y-2">
          <h2 className="font-display text-xl font-bold text-[#9C1F4C]">
            5. Your rights under the Nigeria Data Protection Act 2023
          </h2>
          <p>
            You have the right to see, correct, or delete your personal data, withdraw consent to marketing emails or optional cookies at any time, or ask questions about how your data is handled by emailing{' '}
            <a href={`mailto:${contactEmail}`} className="text-[#D13069] underline">
              {contactEmail}
            </a>
            .
          </p>
        </section>
      </div>

      <div>
        <button
          type="button"
          onClick={() => onNavigate('#/shop')}
          className="inline-flex items-center gap-2 px-6 py-3 min-h-[44px] rounded-full bg-[#D13069] hover:bg-[#9C1F4C] text-white text-sm font-medium cursor-pointer"
        >
          <span>Return to shop</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Cookie Consent Banner                                                      */
/* -------------------------------------------------------------------------- */

export const CookieBanner: React.FC<{
  forceOpen?: boolean;
  onCloseForceOpen?: () => void;
  onNavigate: (hash: string) => void;
}> = ({ forceOpen, onCloseForceOpen, onNavigate }) => {
  const { storeSettings } = useAuth();
  const [choice, setChoice] = useState<'accepted' | 'declined' | null>(() =>
    getCookieConsent()
  );

  useEffect(() => {
    const sync = () => setChoice(getCookieConsent());
    window.addEventListener('bamsthetics:consent-changed', sync);
    return () => window.removeEventListener('bamsthetics:consent-changed', sync);
  }, []);

  if (choice !== null && !forceOpen) {
    return null;
  }

  const handleChoose = (next: 'accepted' | 'declined') => {
    setCookieConsent(next);
    setChoice(next);
    if (next === 'accepted') {
      initAnalyticsIfConsented({
        gaMeasurementId: storeSettings?.gaMeasurementId,
        metaPixelId: storeSettings?.metaPixelId,
      });
    }
    onCloseForceOpen?.();
  };

  return (
    <aside
      aria-label="Cookie notice"
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:max-w-[440px] z-50 bg-[#FFF6F9] border-2 border-[#D13069]/30 rounded-2xl p-5 shadow-lg space-y-3"
    >
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-full bg-[#FCE7EE] flex items-center justify-center shrink-0">
          <Cookie className="w-4 h-4 text-[#D13069]" aria-hidden="true" />
        </div>
        <div className="space-y-1 text-xs sm:text-sm text-[#3A1626]">
          <p className="font-semibold">Cookies on Bamsthetics.ng</p>
          <p className="text-[#7C5666] leading-relaxed">
            Your shopping cart and login session use essential storage so checkout works. Optional analytics cookies only load if you tap Accept.{' '}
            <a
              href="#/privacy"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('#/privacy');
                onCloseForceOpen?.();
              }}
              className="text-[#D13069] underline font-medium"
            >
              Privacy policy
            </a>
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => handleChoose('declined')}
          className="px-4 py-2 min-h-[38px] rounded-full border border-[#F5C3D3] bg-white hover:bg-[#FCE7EE] text-xs font-medium text-[#3A1626] cursor-pointer"
        >
          Decline
        </button>
        <button
          type="button"
          onClick={() => handleChoose('accepted')}
          className="px-5 py-2 min-h-[38px] rounded-full bg-[#D13069] hover:bg-[#9C1F4C] text-white text-xs font-medium cursor-pointer"
        >
          Accept analytics
        </button>
      </div>
    </aside>
  );
};
