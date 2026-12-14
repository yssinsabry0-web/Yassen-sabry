import { useMemo, useState } from 'react';
import { LogOut, Search } from 'lucide-react';
import { useLocale } from './LocaleContext.tsx';
import { QuestionCard } from './QuestionCard.tsx';
import { SponsorSlot } from './SponsorSlot.tsx';
import { filterAndSortQuestions } from '../lib/validation.ts';
import {
  CATEGORY_KEYS,
  type AnswerItem,
  type CommunityStats,
  type QuestionItem,
  type SponsorItem,
} from '../types.ts';

interface FeedPageProps {
  questions: QuestionItem[];
  sponsors: SponsorItem[];
  stats: CommunityStats;
  neighborhoodOptions: string[];
  defaultNeighborhoodName: string;
  loading: boolean;
  error: string | null;
  googleUser: { email: string | null; displayName: string | null } | null;
  onRetry: () => void;
  onPromoteClick: () => void;
  onGoogleSignIn: () => void;
  onGoogleSignOut: () => void;
  onAnswerAdded: (questionId: number, answer: AnswerItem) => void;
  onHelpfulUpdated: (
    questionId: number,
    answerId: number,
    helpfulCount: number,
    hasVotedHelpful: boolean,
  ) => void;
}

export function FeedPage({
  questions,
  sponsors,
  stats,
  neighborhoodOptions,
  defaultNeighborhoodName,
  loading,
  error,
  googleUser,
  onRetry,
  onPromoteClick,
  onGoogleSignIn,
  onGoogleSignOut,
  onAnswerAdded,
  onHelpfulUpdated,
}: FeedPageProps) {
  const { t } = useLocale();
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedNeighborhood, setSelectedNeighborhood] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'recent' | 'helpful' | 'unanswered'>('recent');

  const visibleQuestions = useMemo(
    () =>
      filterAndSortQuestions(questions, {
        category: selectedCategory,
        neighborhood: selectedNeighborhood,
        query: searchQuery,
        sort: sortBy,
      }),
    [questions, selectedCategory, selectedNeighborhood, searchQuery, sortBy],
  );

  return (
    <main className="mx-auto max-w-[1160px] px-4 py-8 sm:px-6 sm:py-10">
      {/* Editorial Masthead */}
      <section className="border-b border-slate-200 pb-7">
        <p className="text-xs font-semibold tracking-wider text-[#14532D]">{t.heroEyebrow}</p>
        <h1 className="mt-2 max-w-2xl font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-[#111827] leading-[1.15]">
          {t.heroTitle}
        </h1>
        <p className="mt-3 max-w-2xl text-[15px] sm:text-base leading-relaxed text-slate-600">
          {t.heroSubtitle}
        </p>

        {/* Search, Neighborhood & Sort Controls */}
        <div className="mt-6 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center max-w-2xl">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.searchPlaceholder}
                aria-label={t.searchAria}
                className="w-full rounded-md border border-slate-300 bg-white py-2.5 ps-10 pe-4 text-sm text-[#111827] placeholder:text-slate-400 focus:border-[#14532D] focus:outline-none focus:ring-2 focus:ring-[#14532D]/15"
              />
            </div>

            <select
              value={selectedNeighborhood}
              onChange={(e) => setSelectedNeighborhood(e.target.value)}
              aria-label={t.neighborhoodFilterAria}
              data-testid="neighborhood-filter"
              className="rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm text-[#111827] focus:border-[#14532D] focus:outline-none focus:ring-2 focus:ring-[#14532D]/15 sm:w-56"
            >
              <option value="all">{t.allNeighborhoods}</option>
              {neighborhoodOptions.map((nb) => (
                <option key={nb} value={nb}>
                  {nb}
                </option>
              ))}
            </select>
          </div>

          <div
            role="group"
            aria-label="Sort questions"
            className="inline-flex items-center rounded-md border border-slate-200 bg-slate-100/80 p-1 self-start md:self-auto"
          >
            {(['recent', 'helpful', 'unanswered'] as const).map((mode) => {
              const label =
                mode === 'recent'
                  ? t.sortRecent
                  : mode === 'helpful'
                    ? t.sortHelpful
                    : t.sortUnanswered;
              const active = sortBy === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setSortBy(mode)}
                  aria-pressed={active}
                  className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-white text-[#111827] shadow-xs'
                      : 'text-slate-600 hover:text-[#111827]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Category Filter Bar */}
        <div
          role="group"
          aria-label="Filter by topic"
          className="mt-4 flex flex-wrap items-center gap-1.5"
        >
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            aria-pressed={selectedCategory === 'all'}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              selectedCategory === 'all'
                ? 'bg-[#111827] text-white'
                : 'bg-white text-slate-600 border border-slate-200 hover:border-slate-300 hover:text-[#111827]'
            }`}
          >
            {t.allCategories}
          </button>
          {CATEGORY_KEYS.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                aria-pressed={active}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#111827] text-white'
                    : 'bg-white text-slate-600 border border-slate-200 hover:border-slate-300 hover:text-[#111827]'
                }`}
              >
                {t.categories[cat]}
              </button>
            );
          })}
        </div>
      </section>

      {/* Main 2-Column Editorial Grid */}
      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
        {/* Left/Main Feed Column */}
        <section aria-label="Neighborhood questions" className="lg:col-span-8 space-y-4">
          {loading ? (
            <div aria-busy="true" className="space-y-4">
              <p className="sr-only">{t.loadingFeed}</p>
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="rounded-lg border border-slate-200 bg-white p-6 animate-pulse space-y-3"
                >
                  <div className="h-3 w-44 rounded bg-slate-200" />
                  <div className="h-6 w-3/4 rounded bg-slate-200" />
                  <div className="h-4 w-full rounded bg-slate-100" />
                  <div className="h-4 w-5/6 rounded bg-slate-100" />
                </div>
              ))}
            </div>
          ) : error ? (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-white p-6 text-center"
            >
              <p className="text-sm font-medium text-red-800">{error}</p>
              <button
                type="button"
                onClick={onRetry}
                className="mt-4 rounded-md bg-[#111827] px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
              >
                {t.retry}
              </button>
            </div>
          ) : visibleQuestions.length === 0 ? (
            <div className="rounded-lg border border-slate-200 bg-white p-8 text-center">
              <h2 className="font-serif text-xl font-semibold text-[#111827]">
                {t.noResultsTitle}
              </h2>
              <p className="mt-2 text-sm text-slate-600">{t.noResultsBody}</p>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('all');
                  setSelectedNeighborhood('all');
                  setSearchQuery('');
                  setSortBy('recent');
                }}
                className="mt-4 rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-[#111827] hover:bg-slate-50 cursor-pointer"
              >
                {t.resetFilters}
              </button>
            </div>
          ) : (
            visibleQuestions.map((q) => (
              <QuestionCard
                key={q.id}
                question={q}
                neighborhoodOptions={neighborhoodOptions}
                defaultNeighborhoodName={defaultNeighborhoodName}
                defaultAuthorName={googleUser?.displayName ?? undefined}
                onAnswerAdded={onAnswerAdded}
                onHelpfulUpdated={onHelpfulUpdated}
              />
            ))
          )}
        </section>

        {/* Right Rail: Sponsor Slot, Ledger & Optional Google Sync */}
        <div className="lg:col-span-4 space-y-6">
          <SponsorSlot sponsors={sponsors} onPromoteClick={onPromoteClick} />

          {/* Quiet Editorial Ledger */}
          <section className="rounded-lg border border-slate-200 bg-white p-5">
            <h2 className="text-xs font-semibold text-slate-500">{t.communityLedgerTitle}</h2>
            <dl className="mt-3.5 grid grid-cols-3 divide-x divide-slate-100 rtl:divide-x-reverse">
              <div className="pe-3">
                <dt className="text-xs text-slate-500">{t.statQuestions}</dt>
                <dd className="mt-1 font-mono text-xl font-medium text-[#111827] tabular-nums">
                  {stats.totalQuestions}
                </dd>
              </div>
              <div className="px-3">
                <dt className="text-xs text-slate-500">{t.statAnswers}</dt>
                <dd className="mt-1 font-mono text-xl font-medium text-[#111827] tabular-nums">
                  {stats.totalAnswers}
                </dd>
              </div>
              <div className="ps-3">
                <dt className="text-xs text-slate-500">{t.statVerified}</dt>
                <dd className="mt-1 font-mono text-xl font-medium text-[#14532D] tabular-nums">
                  {stats.verifiedNeighbors}
                </dd>
              </div>
            </dl>
          </section>

          {/* Optional Firebase Google Sign-In Card */}
          <section className="rounded-lg border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-[#111827]">{t.neighborIdentityTitle}</h2>
            {googleUser ? (
              <div className="mt-2.5 space-y-3">
                <p className="text-xs text-slate-600">
                  {t.signedInAs}{' '}
                  <span className="font-semibold text-[#111827]">
                    {googleUser.displayName || googleUser.email}
                  </span>
                </p>
                <button
                  type="button"
                  onClick={onGoogleSignOut}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.signOut}</span>
                </button>
              </div>
            ) : (
              <div className="mt-2">
                <p className="text-xs leading-relaxed text-slate-600">{t.neighborIdentityBody}</p>
                <button
                  type="button"
                  onClick={onGoogleSignIn}
                  className="mt-3.5 w-full rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#111827] transition-colors hover:bg-slate-50 cursor-pointer"
                >
                  {t.signInGoogle}
                </button>
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
