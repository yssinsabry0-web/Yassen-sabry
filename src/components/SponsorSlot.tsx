import { ExternalLink, Phone } from 'lucide-react';
import { useLocale } from './LocaleContext.tsx';
import type { SponsorItem } from '../types.ts';

interface SponsorSlotProps {
  sponsors: SponsorItem[];
  onPromoteClick: () => void;
}

export function SponsorSlot({ sponsors, onPromoteClick }: SponsorSlotProps) {
  const { t } = useLocale();
  const active = sponsors[0] ?? null;

  return (
    <aside
      aria-label={t.featuredBusinessLabel}
      className="rounded-lg border border-slate-200 bg-white p-5"
    >
      <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#92400E]">
        <span>{t.featuredBusinessLabel}</span>
        {active && (
          <span className="text-slate-500 font-normal truncate">{active.neighborhood}</span>
        )}
      </div>

      {active ? (
        <div className="mt-3">
          <h2
            dir="auto"
            className="font-serif text-lg font-semibold leading-snug text-[#111827] text-start"
          >
            {active.businessName}
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            {t.categories[active.category]}
          </p>
          <p
            dir="auto"
            className="mt-2.5 text-sm font-medium leading-relaxed text-[#1F2937] text-start"
          >
            {active.tagline}
          </p>
          <p dir="auto" className="mt-2 text-sm leading-relaxed text-slate-600 text-start">
            {active.description}
          </p>

          {active.offerText && (
            <div
              dir="auto"
              className="mt-3.5 rounded-md border border-[#14532D]/15 bg-[#F3F7F4] px-3.5 py-2.5 text-xs font-medium leading-relaxed text-[#14532D] text-start"
            >
              {active.offerText}
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3.5 text-xs">
            {active.websiteUrl && (
              <a
                href={active.websiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-semibold text-[#14532D] hover:underline whitespace-nowrap"
              >
                <span>{t.featuredBusinessCta}</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            )}
            {active.phone && (
              <span
                dir="ltr"
                className="inline-flex items-center gap-1.5 font-mono text-slate-600 tabular-nums"
              >
                <Phone className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <span>{active.phone}</span>
              </span>
            )}
          </div>
        </div>
      ) : (
        <p className="mt-3 text-sm leading-relaxed text-slate-600">
          {t.promoteSubtitle}
        </p>
      )}

      <div className="mt-4 border-t border-slate-100 pt-3">
        <button
          type="button"
          onClick={onPromoteClick}
          className="text-xs font-medium text-slate-600 underline decoration-slate-300 underline-offset-4 transition-colors hover:text-[#14532D] hover:decoration-[#14532D] cursor-pointer"
        >
          {t.advertiseLinkText}
        </button>
      </div>
    </aside>
  );
}
