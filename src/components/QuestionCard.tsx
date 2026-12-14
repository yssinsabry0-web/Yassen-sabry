import React, { useState } from 'react';
import { BadgeCheck, ChevronDown, ChevronUp, Pin, ThumbsUp } from 'lucide-react';
import { useLocale } from './LocaleContext.tsx';
import { formatRelativeTime } from '../lib/i18n.ts';
import { getSavedNeighborProfile, saveNeighborProfile } from '../lib/clientId.ts';
import { validateAnswerInput } from '../lib/validation.ts';
import { postAnswer, toggleAnswerHelpful } from '../lib/api.ts';
import type { AnswerItem, QuestionItem } from '../types.ts';

interface QuestionCardProps {
  question: QuestionItem;
  neighborhoodOptions: string[];
  defaultNeighborhoodName: string;
  defaultAuthorName?: string;
  onAnswerAdded: (questionId: number, answer: AnswerItem) => void;
  onHelpfulUpdated: (
    questionId: number,
    answerId: number,
    helpfulCount: number,
    hasVotedHelpful: boolean,
  ) => void;
}

export function QuestionCard({
  question,
  neighborhoodOptions,
  defaultNeighborhoodName,
  defaultAuthorName,
  onAnswerAdded,
  onHelpfulUpdated,
}: QuestionCardProps) {
  const { t } = useLocale();
  const [expanded, setExpanded] = useState(question.isPinned || question.answers.length <= 2);
  const [showReplyForm, setShowReplyForm] = useState(false);

  const saved = getSavedNeighborProfile();
  const [body, setBody] = useState('');
  const [authorName, setAuthorName] = useState(defaultAuthorName || saved.name);
  const [neighborhood, setNeighborhood] = useState(
    saved.neighborhood || defaultNeighborhoodName,
  );
  const [residentYears, setResidentYears] = useState(String(saved.residentYears));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [votingId, setVotingId] = useState<number | null>(null);

  const selectOptions = neighborhoodOptions.includes(neighborhood)
    ? neighborhoodOptions
    : [neighborhood, ...neighborhoodOptions];

  const handleToggleHelpful = async (answerId: number) => {
    if (votingId === answerId) return;
    setVotingId(answerId);
    try {
      const updated = await toggleAnswerHelpful(answerId);
      onHelpfulUpdated(
        question.id,
        updated.answerId,
        updated.helpfulCount,
        updated.hasVotedHelpful,
      );
    } catch {
      // Non-blocking error; keep UI stable
    } finally {
      setVotingId(null);
    }
  };

  const handleReplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    const parsedYears = Number(residentYears);
    const check = validateAnswerInput({
      body,
      authorName,
      neighborhood,
      residentYears: parsedYears,
    });
    if (!check.valid) {
      setErrors(check.errors);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const { answer } = await postAnswer(question.id, {
        body,
        authorName,
        neighborhood,
        residentYears: parsedYears,
      });
      saveNeighborProfile({
        name: authorName.trim(),
        neighborhood: neighborhood.trim(),
        residentYears: parsedYears,
      });
      onAnswerAdded(question.id, answer);
      setBody('');
      setShowReplyForm(false);
      setExpanded(true);
    } catch (err) {
      const message = err instanceof Error ? err.message : t.errorGeneric;
      setSubmitError(message);
    } finally {
      setSubmitting(false);
    }
  };

  const visibleAnswers = expanded ? question.answers : question.answers.slice(0, 1);

  return (
    <article
      data-testid={`question-card-${question.id}`}
      className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6 transition-colors"
    >
      {/* Quiet 1-line unboxed metadata kicker */}
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
        {question.isPinned && (
          <span className="inline-flex items-center gap-1 font-semibold text-[#92400E]">
            <Pin className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.pinnedLabel}</span>
          </span>
        )}
        <span className="font-medium text-slate-700">{t.categories[question.category]}</span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true">·</span>
          <span>{question.neighborhood}</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true">·</span>
          <time dateTime={question.createdAt} className="tabular-nums">
            {formatRelativeTime(question.createdAt, t)}
          </time>
        </span>
      </div>

      {/* Primary Question Headline */}
      <h2
        dir="auto"
        className="mt-2 font-serif text-xl sm:text-[22px] font-semibold leading-snug text-[#111827] text-start"
      >
        {question.title}
      </h2>

      {/* Question Body */}
      <p
        dir="auto"
        className="mt-2.5 max-w-prose text-[15px] leading-relaxed text-[#374151] text-start"
      >
        {question.body}
      </p>

      {/* Author Tenure & Verified Neighbor Byline */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-semibold text-[#111827]">{question.author.name}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono text-[11px] text-slate-500 tabular-nums">
            {t.residentLabel(question.author.residentYears)}
          </span>
          {question.author.isVerified && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-medium text-[#14532D]">
                <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.verifiedNeighbor}</span>
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-4">
          {question.answers.length > 1 && (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              aria-expanded={expanded}
              className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-[#111827] cursor-pointer whitespace-nowrap"
            >
              <span>
                {expanded ? t.hideAnswers : `${t.showAnswers} (${question.answers.length})`}
              </span>
              {expanded ? (
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setShowReplyForm((prev) => !prev);
              if (!expanded) setExpanded(true);
            }}
            aria-expanded={showReplyForm}
            className="font-semibold text-[#14532D] hover:underline cursor-pointer whitespace-nowrap"
          >
            {t.writeAnswer}
          </button>
        </div>
      </div>

      {/* Answers Thread */}
      <div className="mt-4 border-t border-slate-100 pt-4">
        <div className="mb-3 text-xs font-medium text-slate-500 tabular-nums">
          {t.answersCount(question.answers.length)}
        </div>

        {question.answers.length === 0 ? (
          <p className="text-sm text-slate-500 italic">{t.noAnswersYet}</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {visibleAnswers.map((ans) => (
              <li key={ans.id} className="py-3.5 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                  <span className="font-semibold text-[#111827]">{ans.author.name}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-[11px] tabular-nums">
                    {t.residentLabel(ans.author.residentYears)}
                  </span>
                  {ans.author.isVerified && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 font-medium text-[#14532D]">
                        <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{t.verifiedNeighbor}</span>
                      </span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <time dateTime={ans.createdAt} className="tabular-nums">
                    {formatRelativeTime(ans.createdAt, t)}
                  </time>
                </div>

                <p
                  dir="auto"
                  className="mt-1.5 max-w-prose text-sm leading-relaxed text-[#1F2937] text-start"
                >
                  {ans.body}
                </p>

                <div className="mt-2.5 flex items-center">
                  <button
                    type="button"
                    disabled={votingId === ans.id}
                    onClick={() => handleToggleHelpful(ans.id)}
                    aria-pressed={ans.hasVotedHelpful}
                    aria-label={`${ans.hasVotedHelpful ? t.helpfulVoted : t.helpfulLabel} — ${ans.author.name} (${ans.helpfulCount})`}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      ans.hasVotedHelpful
                        ? 'border-[#14532D] bg-[#14532D] text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t.helpfulLabel}</span>
                    <span className="font-mono tabular-nums">{ans.helpfulCount}</span>
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        {/* Inline Reply Form */}
        {showReplyForm && (
          <form
            onSubmit={handleReplySubmit}
            noValidate
            className="mt-4 border-t border-slate-200 pt-4 space-y-3"
          >
            <div>
              <label
                htmlFor={`answer-body-${question.id}`}
                className="block text-xs font-semibold text-slate-700"
              >
                {t.writeAnswer}
              </label>
              <textarea
                id={`answer-body-${question.id}`}
                rows={3}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder={t.answerPlaceholder}
                className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-[#111827] placeholder:text-slate-400 focus:border-[#14532D] focus:outline-none focus:ring-2 focus:ring-[#14532D]/15"
              />
              {errors.body && <p className="mt-1 text-xs text-red-700">{errors.body}</p>}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label
                  htmlFor={`answer-name-${question.id}`}
                  className="block text-xs font-medium text-slate-700"
                >
                  {t.fieldYourName}
                </label>
                <input
                  id={`answer-name-${question.id}`}
                  type="text"
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  placeholder={t.fieldYourNamePlaceholder}
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-[#111827] focus:border-[#14532D] focus:outline-none focus:ring-2 focus:ring-[#14532D]/15"
                />
                {errors.authorName && (
                  <p className="mt-1 text-xs text-red-700">{errors.authorName}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor={`answer-neighborhood-${question.id}`}
                  className="block text-xs font-medium text-slate-700"
                >
                  {t.fieldNeighborhood}
                </label>
                <select
                  id={`answer-neighborhood-${question.id}`}
                  value={neighborhood}
                  onChange={(e) => setNeighborhood(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-[#111827] focus:border-[#14532D] focus:outline-none focus:ring-2 focus:ring-[#14532D]/15"
                >
                  {selectOptions.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor={`answer-years-${question.id}`}
                  className="block text-xs font-medium text-slate-700"
                >
                  {t.fieldResidentYears}
                </label>
                <input
                  id={`answer-years-${question.id}`}
                  type="number"
                  min={0}
                  max={95}
                  value={residentYears}
                  onChange={(e) => setResidentYears(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 font-mono text-sm tabular-nums text-[#111827] focus:border-[#14532D] focus:outline-none focus:ring-2 focus:ring-[#14532D]/15"
                />
                {errors.residentYears && (
                  <p className="mt-1 text-xs text-red-700">{errors.residentYears}</p>
                )}
              </div>
            </div>

            {submitError && (
              <p role="alert" className="text-xs font-medium text-red-700">
                {submitError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setShowReplyForm(false);
                  setErrors({});
                }}
                className="rounded-md px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-md bg-[#14532D] px-4 py-1.5 text-xs font-medium text-white hover:bg-[#166534] disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                {submitting ? t.submitting : t.postAnswer}
              </button>
            </div>
          </form>
        )}
      </div>
    </article>
  );
}
