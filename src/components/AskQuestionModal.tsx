import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useLocale } from './LocaleContext.tsx';
import { getSavedNeighborProfile, saveNeighborProfile } from '../lib/clientId.ts';
import { validateQuestionInput } from '../lib/validation.ts';
import { postQuestion } from '../lib/api.ts';
import { CATEGORY_KEYS, type CategoryKey, type QuestionItem } from '../types.ts';

interface AskQuestionModalProps {
  open: boolean;
  neighborhoodOptions: string[];
  defaultNeighborhoodName: string;
  defaultAuthorName?: string;
  onClose: () => void;
  onCreated: (question: QuestionItem) => void;
}

export function AskQuestionModal({
  open,
  neighborhoodOptions,
  defaultNeighborhoodName,
  defaultAuthorName,
  onClose,
  onCreated,
}: AskQuestionModalProps) {
  const { t } = useLocale();
  const saved = getSavedNeighborProfile();

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState<CategoryKey>('home-trades');
  const [authorName, setAuthorName] = useState(defaultAuthorName || saved.name);
  const [neighborhood, setNeighborhood] = useState(
    saved.neighborhood || defaultNeighborhoodName,
  );
  const [residentYears, setResidentYears] = useState(String(saved.residentYears));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const selectOptions = neighborhoodOptions.includes(neighborhood)
    ? neighborhoodOptions
    : [neighborhood, ...neighborhoodOptions];

  useEffect(() => {
    if (open && defaultAuthorName && !authorName) {
      setAuthorName(defaultAuthorName);
    }
  }, [open, defaultAuthorName, authorName]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);
    const parsedYears = Number(residentYears);
    const check = validateQuestionInput({
      title,
      body,
      category,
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
      const { question } = await postQuestion({
        title,
        body,
        category,
        authorName,
        neighborhood,
        residentYears: parsedYears,
      });
      saveNeighborProfile({
        name: authorName.trim(),
        neighborhood: neighborhood.trim(),
        residentYears: parsedYears,
      });
      setTitle('');
      setBody('');
      onCreated(question);
      onClose();
    } catch (err) {
      const message = err instanceof Error ? err.message : t.errorGeneric;
      setServerError(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ask-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4"
    >
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-lg border border-slate-200 bg-white p-6 shadow-lg">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 id="ask-modal-title" className="font-serif text-2xl font-semibold text-[#111827]">
              {t.modalAskTitle}
            </h2>
            <p className="mt-1 text-sm text-slate-600">{t.modalAskSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
          <div>
            <label htmlFor="ask-title" className="block text-sm font-medium text-[#111827]">
              {t.fieldQuestionTitle}
            </label>
            <input
              id="ask-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t.fieldQuestionTitlePlaceholder}
              className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#111827] placeholder:text-slate-400 focus:border-[#14532D] focus:outline-none focus:ring-2 focus:ring-[#14532D]/15"
            />
            {errors.title && <p className="mt-1 text-xs text-red-700">{errors.title}</p>}
          </div>

          <div>
            <label htmlFor="ask-category" className="block text-sm font-medium text-[#111827]">
              {t.fieldCategory}
            </label>
            <select
              id="ask-category"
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
            <label htmlFor="ask-body" className="block text-sm font-medium text-[#111827]">
              {t.fieldQuestionBody}
            </label>
            <textarea
              id="ask-body"
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder={t.fieldQuestionBodyPlaceholder}
              className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#111827] placeholder:text-slate-400 focus:border-[#14532D] focus:outline-none focus:ring-2 focus:ring-[#14532D]/15"
            />
            {errors.body && <p className="mt-1 text-xs text-red-700">{errors.body}</p>}
          </div>

          <div className="grid grid-cols-1 gap-3.5 border-t border-slate-100 pt-4 sm:grid-cols-3">
            <div>
              <label htmlFor="ask-author" className="block text-xs font-medium text-slate-700">
                {t.fieldYourName}
              </label>
              <input
                id="ask-author"
                type="text"
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                placeholder={t.fieldYourNamePlaceholder}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-[#111827] focus:border-[#14532D] focus:outline-none focus:ring-2 focus:ring-[#14532D]/15"
              />
              {errors.authorName && (
                <p className="mt-1 text-xs text-red-700">{errors.authorName}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="ask-neighborhood"
                className="block text-xs font-medium text-slate-700"
              >
                {t.fieldNeighborhood}
              </label>
              <select
                id="ask-neighborhood"
                value={neighborhood}
                onChange={(e) => setNeighborhood(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-[#111827] focus:border-[#14532D] focus:outline-none focus:ring-2 focus:ring-[#14532D]/15"
              >
                {selectOptions.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
              {errors.neighborhood && (
                <p className="mt-1 text-xs text-red-700">{errors.neighborhood}</p>
              )}
            </div>

            <div>
              <label htmlFor="ask-years" className="block text-xs font-medium text-slate-700">
                {t.fieldResidentYears}
              </label>
              <input
                id="ask-years"
                type="number"
                min={0}
                max={95}
                value={residentYears}
                onChange={(e) => setResidentYears(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-sm tabular-nums text-[#111827] focus:border-[#14532D] focus:outline-none focus:ring-2 focus:ring-[#14532D]/15"
              />
              {errors.residentYears && (
                <p className="mt-1 text-xs text-red-700">{errors.residentYears}</p>
              )}
            </div>
          </div>

          {serverError && (
            <p role="alert" className="text-sm font-medium text-red-700">
              {serverError}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-md bg-[#14532D] px-5 py-2 text-sm font-medium text-white hover:bg-[#166534] disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              {submitting ? t.submitting : t.submitQuestion}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
