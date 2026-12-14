import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { useLocale } from './LocaleContext.tsx';
import { submitSponsorInquiry } from '../lib/api.ts';
import { validateSponsorInquiryInput } from '../lib/validation.ts';
import { CATEGORY_KEYS, type CategoryKey } from '../types.ts';

interface PromotePageProps {
  neighborhoodOptions: string[];
  defaultNeighborhoodName: string;
  onBackToFeed: () => void;
}

export function PromotePage({
  neighborhoodOptions,
  defaultNeighborhoodName,
  onBackToFeed,
}: PromotePageProps) {
  const { t } = useLocale();
  const [businessName, setBusinessName] = useState('');
  const [contactName, setContactName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [category, setCategory] = useState<CategoryKey>('home-trades');
  const [neighborhood, setNeighborhood] = useState<string>(defaultNeighborhoodName);
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const selectOptions = neighborhoodOptions.includes(neighborhood)
    ? neighborhoodOptions
    : [neighborhood, ...neighborhoodOptions];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);
    const check = validateSponsorInquiryInput({
      businessName,
      contactName,
      email,
      category,
      neighborhood,
      websiteUrl,
      message,
    });
    if (!check.valid) {
      setErrors(check.errors);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      await submitSponsorInquiry({
        businessName,
        contactName,
        email,
        phone,
        category,
        neighborhood,
        websiteUrl,
        message,
      });
      setSubmitted(true);
      setBusinessName('');
      setContactName('');
      setEmail('');
      setPhone('');
      setWebsiteUrl('');
      setMessage('');
    } catch (err) {
      setServerError(err instanceof Error ? err.message : t.errorGeneric);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="mx-auto max-w-[1160px] px-4 py-8 sm:px-6 sm:py-10">
      <button
        type="button"
        onClick={onBackToFeed}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#111827] cursor-pointer"
      >
        <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
        <span>{t.backToFeed}</span>
      </button>

      <div className="mt-6 grid grid-cols-1 gap-10 lg:grid-cols-12 items-start">
        {/* Left Editorial Explanation */}
        <section className="lg:col-span-5 space-y-6">
          <div>
            <p className="text-xs font-semibold tracking-wider text-[#92400E]">{t.promoteEyebrow}</p>
            <h1 className="mt-2 font-serif text-3xl sm:text-4xl font-semibold leading-[1.15] text-[#111827]">
              {t.promoteTitle}
            </h1>
            <p className="mt-3 text-[15px] leading-relaxed text-slate-600">{t.promoteSubtitle}</p>
          </div>

          <div className="border-t border-slate-200 pt-6">
            <h2 className="font-serif text-lg font-semibold text-[#111827]">{t.promoteHowTitle}</h2>
            <ol className="mt-4 space-y-5">
              {t.promoteSteps.map((step) => (
                <li key={step.title} className="space-y-1">
                  <h3 className="text-sm font-semibold text-[#111827]">{step.title}</h3>
                  <p className="text-sm leading-relaxed text-slate-600">{step.detail}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Right Inquiry Form */}
        <section className="lg:col-span-7 rounded-lg border border-slate-200 bg-white p-6 sm:p-8">
          {submitted ? (
            <div className="py-6 space-y-4">
              <div className="inline-flex items-center gap-2 text-[#14532D]">
                <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
                <h2 className="font-serif text-2xl font-semibold text-[#111827]">
                  {t.inquirySuccessTitle}
                </h2>
              </div>
              <p className="max-w-prose text-sm leading-relaxed text-slate-600">
                {t.inquirySuccessBody}
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={onBackToFeed}
                  className="rounded-md bg-[#14532D] px-4 py-2 text-sm font-medium text-white hover:bg-[#166534] cursor-pointer"
                >
                  {t.backToFeed}
                </button>
                <button
                  type="button"
                  onClick={() => setSubmitted(false)}
                  className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {t.inquirySubmitAnother}
                </button>
              </div>
            </div>
          ) : (
            <>
              <h2 className="font-serif text-2xl font-semibold text-[#111827]">
                {t.promoteFormTitle}
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">{t.promoteFormNote}</p>

              <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="promote-business"
                      className="block text-sm font-medium text-[#111827]"
                    >
                      {t.fieldBusinessName}
                    </label>
                    <input
                      id="promote-business"
                      type="text"
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#111827] focus:border-[#14532D] focus:outline-none focus:ring-2 focus:ring-[#14532D]/15"
                    />
                    {errors.businessName && (
                      <p className="mt-1 text-xs text-red-700">{errors.businessName}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="promote-contact"
                      className="block text-sm font-medium text-[#111827]"
                    >
                      {t.fieldContactName}
                    </label>
                    <input
                      id="promote-contact"
                      type="text"
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#111827] focus:border-[#14532D] focus:outline-none focus:ring-2 focus:ring-[#14532D]/15"
                    />
                    {errors.contactName && (
                      <p className="mt-1 text-xs text-red-700">{errors.contactName}</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="promote-email"
                      className="block text-sm font-medium text-[#111827]"
                    >
                      {t.fieldEmail}
                    </label>
                    <input
                      id="promote-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#111827] focus:border-[#14532D] focus:outline-none focus:ring-2 focus:ring-[#14532D]/15"
                    />
                    {errors.email && <p className="mt-1 text-xs text-red-700">{errors.email}</p>}
                  </div>

                  <div>
                    <label
                      htmlFor="promote-phone"
                      className="block text-sm font-medium text-[#111827]"
                    >
                      {t.fieldPhone}
                    </label>
                    <input
                      id="promote-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3.5 py-2 font-mono text-sm tabular-nums text-[#111827] focus:border-[#14532D] focus:outline-none focus:ring-2 focus:ring-[#14532D]/15"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="promote-category"
                      className="block text-sm font-medium text-[#111827]"
                    >
                      {t.fieldCategory}
                    </label>
                    <select
                      id="promote-category"
                      value={category}
                      onChange={(e) => setCategory(e.target.value as CategoryKey)}
                      className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#111827] focus:border-[#14532D] focus:outline-none focus:ring-2 focus:ring-[#14532D]/15"
                    >
                      {CATEGORY_KEYS.map((key) => (
                        <option key={key} value={key}>
                          {t.categories[key]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="promote-neighborhood"
                      className="block text-sm font-medium text-[#111827]"
                    >
                      {t.fieldNeighborhood}
                    </label>
                    <select
                      id="promote-neighborhood"
                      value={neighborhood}
                      onChange={(e) => setNeighborhood(e.target.value)}
                      className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#111827] focus:border-[#14532D] focus:outline-none focus:ring-2 focus:ring-[#14532D]/15"
                    >
                      {selectOptions.map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="promote-website"
                    className="block text-sm font-medium text-[#111827]"
                  >
                    {t.fieldWebsite}
                  </label>
                  <input
                    id="promote-website"
                    type="url"
                    value={websiteUrl}
                    onChange={(e) => setWebsiteUrl(e.target.value)}
                    placeholder="https://yourbusiness.com"
                    className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#111827] placeholder:text-slate-400 focus:border-[#14532D] focus:outline-none focus:ring-2 focus:ring-[#14532D]/15"
                  />
                  {errors.websiteUrl && (
                    <p className="mt-1 text-xs text-red-700">{errors.websiteUrl}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="promote-pitch"
                    className="block text-sm font-medium text-[#111827]"
                  >
                    {t.fieldPitch}
                  </label>
                  <textarea
                    id="promote-pitch"
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#111827] focus:border-[#14532D] focus:outline-none focus:ring-2 focus:ring-[#14532D]/15"
                  />
                  {errors.message && <p className="mt-1 text-xs text-red-700">{errors.message}</p>}
                </div>

                {serverError && (
                  <p role="alert" className="text-sm font-medium text-red-700">
                    {serverError}
                  </p>
                )}

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-md bg-[#14532D] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#166534] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                  >
                    {submitting ? t.submitting : t.submitInquiry}
                  </button>
                </div>
              </form>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
