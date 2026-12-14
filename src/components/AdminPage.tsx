import React, { useCallback, useEffect, useState } from 'react';
import { BadgeCheck, Lock, LogOut, Pin, Trash2 } from 'lucide-react';
import { useLocale } from './LocaleContext.tsx';
import {
  addSponsor,
  approveInquiry,
  fetchAdminOverview,
  getAdminStatus,
  loginAdminPassphrase,
  logoutAdmin,
  patchInquiryStatus,
  patchNeighborVerify,
  patchQuestionPin,
  patchSponsorActive,
  removeAnswer,
  removeQuestion,
  removeSponsor,
  setupAdminPassphrase,
} from '../lib/api.ts';
import { validateSponsorInput } from '../lib/validation.ts';
import {
  CATEGORY_KEYS,
  type AdminStatus,
  type CategoryKey,
  type NeighborSummary,
  type QuestionItem,
  type SponsorInquiryItem,
  type SponsorItem,
} from '../types.ts';

interface AdminPageProps {
  neighborhoodOptions: string[];
  defaultNeighborhoodName: string;
  googleUser: { email: string | null; displayName: string | null } | null;
  onGoogleSignIn: () => Promise<void>;
  onGoogleSignOut: () => Promise<void>;
  onDataChanged: () => void;
}

type AdminTab = 'questions' | 'neighbors' | 'sponsors' | 'inquiries';

export function AdminPage({
  neighborhoodOptions,
  defaultNeighborhoodName,
  googleUser,
  onGoogleSignIn,
  onGoogleSignOut,
  onDataChanged,
}: AdminPageProps) {
  const { t } = useLocale();
  const [status, setStatus] = useState<AdminStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const [passphrase, setPassphrase] = useState('');
  const [confirmPassphrase, setConfirmPassphrase] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('questions');
  const [overviewLoading, setOverviewLoading] = useState(false);
  const [overviewError, setOverviewError] = useState<string | null>(null);
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [neighbors, setNeighbors] = useState<NeighborSummary[]>([]);
  const [sponsors, setSponsors] = useState<SponsorItem[]>([]);
  const [inquiries, setInquiries] = useState<SponsorInquiryItem[]>([]);

  // New sponsor form state
  const [spName, setSpName] = useState('');
  const [spCategory, setSpCategory] = useState<CategoryKey>('home-trades');
  const [spTagline, setSpTagline] = useState('');
  const [spDescription, setSpDescription] = useState('');
  const [spOffer, setSpOffer] = useState('');
  const [spWebsite, setSpWebsite] = useState('');
  const [spPhone, setSpPhone] = useState('');
  const [spNeighborhood, setSpNeighborhood] = useState<string>(defaultNeighborhoodName);
  const [spErrors, setSpErrors] = useState<Record<string, string>>({});
  const [spSubmitting, setSpSubmitting] = useState(false);

  const loadOverview = useCallback(async () => {
    setOverviewLoading(true);
    setOverviewError(null);
    try {
      const data = await fetchAdminOverview();
      setQuestions(data.questions);
      setNeighbors(data.neighbors);
      setSponsors(data.sponsors);
      setInquiries(data.inquiries);
    } catch (err) {
      setOverviewError(err instanceof Error ? err.message : t.errorGeneric);
    } finally {
      setOverviewLoading(false);
    }
  }, [t.errorGeneric]);

  const refreshStatus = useCallback(async () => {
    setLoadingStatus(true);
    try {
      const s = await getAdminStatus();
      setStatus(s);
      if (s.authenticated) {
        await loadOverview();
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : t.errorGeneric);
    } finally {
      setLoadingStatus(false);
    }
  }, [loadOverview, t.errorGeneric]);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus, googleUser?.email]);

  const handlePassphraseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!status) return;

    if (status.needsSetup) {
      if (passphrase.trim().length < 8) {
        setAuthError('Passphrase must be at least 8 characters long.');
        return;
      }
      if (passphrase !== confirmPassphrase) {
        setAuthError('Passphrases do not match.');
        return;
      }
      setAuthSubmitting(true);
      try {
        await setupAdminPassphrase(passphrase.trim());
        setPassphrase('');
        setConfirmPassphrase('');
        await refreshStatus();
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : t.errorGeneric);
      } finally {
        setAuthSubmitting(false);
      }
    } else {
      if (!passphrase) {
        setAuthError('Please enter the admin passphrase.');
        return;
      }
      setAuthSubmitting(true);
      try {
        await loginAdminPassphrase(passphrase);
        setPassphrase('');
        await refreshStatus();
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : t.errorGeneric);
      } finally {
        setAuthSubmitting(false);
      }
    }
  };

  const handleSignOut = async () => {
    await logoutAdmin();
    if (status?.method === 'firebase') {
      await onGoogleSignOut();
    }
    await refreshStatus();
  };

  const handleTogglePin = async (q: QuestionItem) => {
    const updated = await patchQuestionPin(q.id, !q.isPinned);
    setQuestions((prev) =>
      prev.map((item) => (item.id === q.id ? { ...item, isPinned: updated.isPinned } : item)),
    );
    onDataChanged();
  };

  const handleDeleteQuestion = async (id: number) => {
    await removeQuestion(id);
    setQuestions((prev) => prev.filter((item) => item.id !== id));
    onDataChanged();
  };

  const handleDeleteAnswer = async (questionId: number, answerId: number) => {
    await removeAnswer(answerId);
    setQuestions((prev) =>
      prev.map((item) =>
        item.id === questionId
          ? { ...item, answers: item.answers.filter((a) => a.id !== answerId) }
          : item,
      ),
    );
    onDataChanged();
  };

  const handleToggleVerify = async (n: NeighborSummary) => {
    const updated = await patchNeighborVerify(n.id, !n.isVerified);
    setNeighbors((prev) =>
      prev.map((item) =>
        item.id === n.id ? { ...item, isVerified: updated.isVerified } : item,
      ),
    );
    setQuestions((prev) =>
      prev.map((q) => ({
        ...q,
        author: q.author.id === n.id ? { ...q.author, isVerified: updated.isVerified } : q.author,
        answers: q.answers.map((a) => ({
          ...a,
          author:
            a.author.id === n.id ? { ...a.author, isVerified: updated.isVerified } : a.author,
        })),
      })),
    );
    onDataChanged();
  };

  const handleCreateSponsor = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateSponsorInput({
      businessName: spName,
      category: spCategory,
      tagline: spTagline,
      description: spDescription,
      neighborhood: spNeighborhood,
      websiteUrl: spWebsite,
    });
    if (!check.valid) {
      setSpErrors(check.errors);
      return;
    }
    setSpErrors({});
    setSpSubmitting(true);
    try {
      const { sponsor } = await addSponsor({
        businessName: spName,
        category: spCategory,
        tagline: spTagline,
        description: spDescription,
        offerText: spOffer,
        websiteUrl: spWebsite,
        phone: spPhone,
        neighborhood: spNeighborhood,
      });
      setSponsors((prev) => [sponsor, ...prev]);
      setSpName('');
      setSpTagline('');
      setSpDescription('');
      setSpOffer('');
      setSpWebsite('');
      setSpPhone('');
      onDataChanged();
    } catch (err) {
      setOverviewError(err instanceof Error ? err.message : t.errorGeneric);
    } finally {
      setSpSubmitting(false);
    }
  };

  const handleToggleSponsorActive = async (sp: SponsorItem) => {
    const updated = await patchSponsorActive(sp.id, !sp.isActive);
    setSponsors((prev) =>
      prev.map((item) => (item.id === sp.id ? { ...item, isActive: updated.isActive } : item)),
    );
    onDataChanged();
  };

  const handleDeleteSponsor = async (id: number) => {
    await removeSponsor(id);
    setSponsors((prev) => prev.filter((item) => item.id !== id));
    onDataChanged();
  };

  const handleInquiryStatus = async (id: number, nextStatus: SponsorInquiryItem['status']) => {
    const updated = await patchInquiryStatus(id, nextStatus);
    setInquiries((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status: updated.status } : item)),
    );
  };

  const handleApproveInquiry = async (id: number) => {
    const { sponsor } = await approveInquiry(id);
    setSponsors((prev) => [sponsor, ...prev]);
    setInquiries((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status: 'approved' } : item)),
    );
    onDataChanged();
  };

  if (loadingStatus) {
    return (
      <main className="mx-auto max-w-[1160px] px-4 py-12 sm:px-6">
        <div className="mx-auto max-w-md rounded-lg border border-slate-200 bg-white p-8 animate-pulse space-y-4">
          <div className="h-6 w-48 rounded bg-slate-200" />
          <div className="h-4 w-full rounded bg-slate-100" />
          <div className="h-10 w-full rounded bg-slate-100" />
        </div>
      </main>
    );
  }

  // Unauthenticated: Admin Login or First-Run Passphrase Setup
  if (!status?.authenticated) {
    const isSetup = Boolean(status?.needsSetup);
    return (
      <main className="mx-auto max-w-[1160px] px-4 py-12 sm:px-6">
        <section className="mx-auto max-w-md rounded-lg border border-slate-200 bg-white p-6 sm:p-8">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#14532D]">
            <Lock className="h-4 w-4" aria-hidden="true" />
            <span>{t.navAdmin}</span>
          </div>
          <h1 className="mt-2 font-serif text-2xl font-semibold text-[#111827]">
            {isSetup ? t.adminSetupTitle : t.adminLoginTitle}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            {isSetup ? t.adminSetupBody : t.adminLoginBody}
          </p>

          <form onSubmit={handlePassphraseSubmit} noValidate className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="admin-passphrase"
                className="block text-sm font-medium text-[#111827]"
              >
                {t.adminPassphraseLabel}
              </label>
              <input
                id="admin-passphrase"
                type="password"
                autoComplete={isSetup ? 'new-password' : 'current-password'}
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
                className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#111827] focus:border-[#14532D] focus:outline-none focus:ring-2 focus:ring-[#14532D]/15"
              />
            </div>

            {isSetup && (
              <div>
                <label
                  htmlFor="admin-passphrase-confirm"
                  className="block text-sm font-medium text-[#111827]"
                >
                  {t.adminPassphraseConfirmLabel}
                </label>
                <input
                  id="admin-passphrase-confirm"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassphrase}
                  onChange={(e) => setConfirmPassphrase(e.target.value)}
                  className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#111827] focus:border-[#14532D] focus:outline-none focus:ring-2 focus:ring-[#14532D]/15"
                />
              </div>
            )}

            {authError && (
              <p role="alert" className="text-xs font-medium text-red-700">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full rounded-md bg-[#14532D] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#166534] disabled:opacity-60 cursor-pointer"
            >
              {authSubmitting ? t.submitting : isSetup ? t.adminClaimBtn : t.adminSignInBtn}
            </button>
          </form>

          <div className="mt-6 border-t border-slate-100 pt-5">
            <p className="text-xs text-slate-500">{t.adminOrGoogle}</p>
            <button
              type="button"
              onClick={() => void onGoogleSignIn().then(() => refreshStatus())}
              className="mt-2.5 w-full rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-[#111827] hover:bg-slate-50 cursor-pointer"
            >
              {t.signInGoogle}
            </button>
          </div>
        </section>
      </main>
    );
  }

  const pendingInquiriesCount = inquiries.filter((i) => i.status === 'pending').length;

  return (
    <main className="mx-auto max-w-[1160px] px-4 py-8 sm:px-6 sm:py-10">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-[#111827]">{t.adminTitle}</h1>
          <p className="mt-1.5 text-sm text-slate-600">{t.adminSubtitle}</p>
        </div>

        <button
          type="button"
          onClick={handleSignOut}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t.adminSignOutBtn}</span>
        </button>
      </div>

      {/* Admin Section Tabs */}
      <div
        role="tablist"
        aria-label="Moderation sections"
        className="mt-6 flex flex-wrap items-center gap-1.5 border-b border-slate-200 pb-4"
      >
        {(
          [
            { id: 'questions', label: `${t.adminTabQuestions} (${questions.length})` },
            { id: 'neighbors', label: `${t.adminTabNeighbors} (${neighbors.length})` },
            { id: 'sponsors', label: `${t.adminTabSponsors} (${sponsors.length})` },
            {
              id: 'inquiries',
              label:
                pendingInquiriesCount > 0
                  ? `${t.adminTabInquiries} (${pendingInquiriesCount})`
                  : `${t.adminTabInquiries} (${inquiries.length})`,
            },
          ] as { id: AdminTab; label: string }[]
        ).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer tabular-nums ${
                active
                  ? 'bg-[#111827] text-white'
                  : 'bg-white text-slate-600 border border-slate-200 hover:text-[#111827]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {overviewError && (
        <div role="alert" className="mt-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {overviewError}
        </div>
      )}

      {overviewLoading ? (
        <div className="mt-6 space-y-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-20 rounded-lg border border-slate-200 bg-white animate-pulse" />
          ))}
        </div>
      ) : activeTab === 'questions' ? (
        <section className="mt-6 space-y-4">
          {questions.map((q) => (
            <div key={q.id} className="rounded-lg border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                    {q.isPinned && (
                      <>
                        <span className="font-semibold text-[#92400E]">{t.pinnedLabel}</span>
                        <span aria-hidden="true">·</span>
                      </>
                    )}
                    <span>{t.categories[q.category]}</span>
                    <span aria-hidden="true">·</span>
                    <span>{q.author.name}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{t.answersCount(q.answers.length)}</span>
                  </div>
                  <h2 dir="auto" className="mt-1 font-serif text-lg font-semibold text-[#111827] text-start">
                    {q.title}
                  </h2>
                  <p dir="auto" className="mt-1 text-sm text-slate-600 text-start">{q.body}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleTogglePin(q)}
                    aria-label={`${q.isPinned ? t.unpinAction : t.pinAction} "${q.title}"`}
                    className={`inline-flex items-center gap-1 rounded-md border px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
                      q.isPinned
                        ? 'border-[#92400E] bg-[#FEF3C7] text-[#92400E]'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Pin className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{q.isPinned ? t.unpinAction : t.pinAction}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteQuestion(q.id)}
                    aria-label={`${t.deleteAction} "${q.title}"`}
                    className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer whitespace-nowrap"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t.deleteAction}</span>
                  </button>
                </div>
              </div>

              {q.answers.length > 0 && (
                <ul className="mt-4 divide-y divide-slate-100 border-t border-slate-100 pt-3">
                  {q.answers.map((a) => (
                    <li
                      key={a.id}
                      className="flex flex-wrap items-start justify-between gap-3 py-2.5 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <span className="font-semibold text-[#111827]">{a.author.name}</span>
                        <span className="mx-1.5 text-slate-400">·</span>
                        <span className="font-mono text-slate-500 tabular-nums">
                          {a.helpfulCount} {t.helpfulLabel}
                        </span>
                        <p className="mt-1 text-slate-600">{a.body}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleDeleteAnswer(q.id, a.id)}
                        aria-label={`${t.deleteAction} answer by ${a.author.name}`}
                        className="rounded px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer shrink-0"
                      >
                        {t.deleteAction}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </section>
      ) : activeTab === 'neighbors' ? (
        <section className="mt-6 overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-start text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-4 py-3 text-start font-medium">{t.fieldYourName}</th>
                <th className="px-4 py-3 text-start font-medium">{t.fieldNeighborhood}</th>
                <th className="px-4 py-3 text-end font-medium">{t.fieldResidentYears}</th>
                <th className="px-4 py-3 text-end font-medium">{t.statQuestions}</th>
                <th className="px-4 py-3 text-end font-medium">{t.statAnswers}</th>
                <th className="px-4 py-3 text-start font-medium">{t.verifiedNeighbor}</th>
                <th className="px-4 py-3 text-end font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {neighbors.map((n) => (
                <tr key={n.id} className="hover:bg-slate-50/60">
                  <td className="px-4 py-3 font-medium text-[#111827]">{n.name}</td>
                  <td className="px-4 py-3 text-slate-600">{n.neighborhood}</td>
                  <td className="px-4 py-3 text-end font-mono tabular-nums text-slate-700">
                    {n.residentYears}
                  </td>
                  <td className="px-4 py-3 text-end font-mono tabular-nums text-slate-700">
                    {n.questionCount ?? 0}
                  </td>
                  <td className="px-4 py-3 text-end font-mono tabular-nums text-slate-700">
                    {n.answerCount ?? 0}
                  </td>
                  <td className="px-4 py-3">
                    {n.isVerified ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#14532D]">
                        <BadgeCheck className="h-4 w-4" aria-hidden="true" />
                        <span>{t.verifiedNeighbor}</span>
                      </span>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-end">
                    <button
                      type="button"
                      onClick={() => void handleToggleVerify(n)}
                      aria-label={`${n.isVerified ? t.unverifyAction : t.verifyAction} for ${n.name}`}
                      className={`rounded-md border px-3 py-1 text-xs font-medium cursor-pointer whitespace-nowrap ${
                        n.isVerified
                          ? 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                          : 'border-[#14532D] bg-[#14532D] text-white hover:bg-[#166534]'
                      }`}
                    >
                      {n.isVerified ? t.unverifyAction : t.verifyAction}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : activeTab === 'sponsors' ? (
        <section className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
          {/* Publish Sponsor Form */}
          <form
            onSubmit={handleCreateSponsor}
            noValidate
            className="lg:col-span-5 rounded-lg border border-slate-200 bg-white p-5 space-y-3.5"
          >
            <h2 className="font-serif text-lg font-semibold text-[#111827]">{t.addSponsorTitle}</h2>
            <div>
              <label htmlFor="sp-name" className="block text-xs font-medium text-slate-700">
                {t.fieldBusinessName}
              </label>
              <input
                id="sp-name"
                type="text"
                value={spName}
                onChange={(e) => setSpName(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
              {spErrors.businessName && (
                <p className="mt-1 text-xs text-red-700">{spErrors.businessName}</p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="sp-cat" className="block text-xs font-medium text-slate-700">
                  {t.fieldCategory}
                </label>
                <select
                  id="sp-cat"
                  value={spCategory}
                  onChange={(e) => setSpCategory(e.target.value as CategoryKey)}
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm"
                >
                  {CATEGORY_KEYS.map((k) => (
                    <option key={k} value={k}>
                      {t.categories[k]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="sp-area" className="block text-xs font-medium text-slate-700">
                  {t.fieldNeighborhood}
                </label>
                <input
                  id="sp-area"
                  type="text"
                  list="admin-neighborhood-options"
                  value={spNeighborhood}
                  onChange={(e) => setSpNeighborhood(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
                <datalist id="admin-neighborhood-options">
                  {neighborhoodOptions.map((nb) => (
                    <option key={nb} value={nb} />
                  ))}
                </datalist>
              </div>
            </div>

            <div>
              <label htmlFor="sp-tagline" className="block text-xs font-medium text-slate-700">
                {t.fieldTagline}
              </label>
              <input
                id="sp-tagline"
                type="text"
                value={spTagline}
                onChange={(e) => setSpTagline(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
              {spErrors.tagline && <p className="mt-1 text-xs text-red-700">{spErrors.tagline}</p>}
            </div>

            <div>
              <label htmlFor="sp-desc" className="block text-xs font-medium text-slate-700">
                {t.fieldDescription}
              </label>
              <textarea
                id="sp-desc"
                rows={3}
                value={spDescription}
                onChange={(e) => setSpDescription(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
              {spErrors.description && (
                <p className="mt-1 text-xs text-red-700">{spErrors.description}</p>
              )}
            </div>

            <div>
              <label htmlFor="sp-offer" className="block text-xs font-medium text-slate-700">
                {t.fieldOffer}
              </label>
              <input
                id="sp-offer"
                type="text"
                value={spOffer}
                onChange={(e) => setSpOffer(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="sp-website" className="block text-xs font-medium text-slate-700">
                  {t.fieldWebsite}
                </label>
                <input
                  id="sp-website"
                  type="url"
                  value={spWebsite}
                  onChange={(e) => setSpWebsite(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
                {spErrors.websiteUrl && (
                  <p className="mt-1 text-xs text-red-700">{spErrors.websiteUrl}</p>
                )}
              </div>
              <div>
                <label htmlFor="sp-phone" className="block text-xs font-medium text-slate-700">
                  {t.fieldPhone}
                </label>
                <input
                  id="sp-phone"
                  type="tel"
                  value={spPhone}
                  onChange={(e) => setSpPhone(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={spSubmitting}
              className="w-full rounded-md bg-[#14532D] px-4 py-2 text-sm font-medium text-white hover:bg-[#166534] disabled:opacity-60 cursor-pointer"
            >
              {spSubmitting ? t.submitting : t.addSponsorBtn}
            </button>
          </form>

          {/* Existing Sponsors List */}
          <div className="lg:col-span-7 space-y-4">
            {sponsors.map((sp) => (
              <div key={sp.id} className="rounded-lg border border-slate-200 bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span
                        className={`font-semibold ${sp.isActive ? 'text-[#14532D]' : 'text-slate-400'}`}
                      >
                        {sp.isActive ? 'Active' : 'Paused'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{t.categories[sp.category]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{sp.neighborhood}</span>
                    </div>
                    <h3 className="mt-1 font-serif text-lg font-semibold text-[#111827]">
                      {sp.businessName}
                    </h3>
                    <p className="mt-1 text-sm text-slate-700">{sp.tagline}</p>
                    <p className="mt-1 text-xs text-slate-500">{sp.description}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleToggleSponsorActive(sp)}
                      className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      {sp.isActive ? t.pauseAction : t.activateAction}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteSponsor(sp.id)}
                      aria-label={`${t.deleteAction} ${sp.businessName}`}
                      className="rounded-md border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer"
                    >
                      {t.deleteAction}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : (
        <section className="mt-6 space-y-4">
          {inquiries.map((inq) => {
            const statusLabel =
              inq.status === 'pending'
                ? t.statusPending
                : inq.status === 'contacted'
                  ? t.statusContacted
                  : inq.status === 'approved'
                    ? t.statusApproved
                    : t.statusArchived;
            return (
              <div key={inq.id} className="rounded-lg border border-slate-200 bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                      <span
                        className={`font-semibold ${
                          inq.status === 'approved'
                            ? 'text-[#14532D]'
                            : inq.status === 'pending'
                              ? 'text-[#92400E]'
                              : 'text-slate-600'
                        }`}
                      >
                        {statusLabel}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{t.categories[inq.category]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{inq.neighborhood}</span>
                    </div>
                    <h2 dir="auto" className="mt-1 font-serif text-lg font-semibold text-[#111827] text-start">
                      {inq.businessName}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-600">
                      {inq.contactName} · {inq.email}
                      {inq.phone ? ` · ${inq.phone}` : ''}
                    </p>
                    <p dir="auto" className="mt-2.5 max-w-prose text-sm leading-relaxed text-slate-700 text-start">
                      {inq.message}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {inq.status !== 'approved' && (
                      <button
                        type="button"
                        onClick={() => void handleApproveInquiry(inq.id)}
                        className="rounded-md bg-[#14532D] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#166534] cursor-pointer whitespace-nowrap"
                      >
                        {t.approveToSponsor}
                      </button>
                    )}
                    {inq.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => void handleInquiryStatus(inq.id, 'contacted')}
                        className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                      >
                        {t.markContacted}
                      </button>
                    )}
                    {inq.status !== 'archived' && (
                      <button
                        type="button"
                        onClick={() => void handleInquiryStatus(inq.id, 'archived')}
                        className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                      >
                        {t.archiveAction}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </section>
      )}
    </main>
  );
}
