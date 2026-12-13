import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { useLocale } from './LocaleContext.tsx';

export type AppRoute = '/' | '/promote' | '/admin' | '/admin/login';

interface HeaderProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  onOpenAsk: () => void;
}

export function Header({ currentRoute, onNavigate, onOpenAsk }: HeaderProps) {
  const { t, toggleLocale } = useLocale();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isFeed = currentRoute === '/';
  const isPromote = currentRoute === '/promote';
  const isAdmin = currentRoute === '/admin' || currentRoute === '/admin/login';

  const handleNav = (route: AppRoute) => {
    setMobileMenuOpen(false);
    onNavigate(route);
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1160px] items-center justify-between gap-4 md:gap-8 px-4 py-3 sm:px-6">
        {/* Zone 1: Single-line brand wordmark */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            handleNav('/');
          }}
          className="font-serif text-lg sm:text-xl font-semibold tracking-tight text-[#111827] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#14532D]"
        >
          {t.brand}
        </a>

        {/* Zone 2: Clean single-line desktop navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
        >
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              handleNav('/');
            }}
            aria-current={isFeed ? 'page' : undefined}
            className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 ${
              isFeed
                ? 'border-[#14532D] text-[#111827]'
                : 'border-transparent hover:text-[#111827]'
            }`}
          >
            {t.navFeed}
          </a>
          <a
            href="/promote"
            onClick={(e) => {
              e.preventDefault();
              handleNav('/promote');
            }}
            aria-current={isPromote ? 'page' : undefined}
            className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 ${
              isPromote
                ? 'border-[#14532D] text-[#111827]'
                : 'border-transparent hover:text-[#111827]'
            }`}
          >
            {t.navAdvertise}
          </a>
          <a
            href="/admin"
            onClick={(e) => {
              e.preventDefault();
              handleNav('/admin');
            }}
            aria-current={isAdmin ? 'page' : undefined}
            className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 ${
              isAdmin
                ? 'border-[#14532D] text-[#111827]'
                : 'border-transparent hover:text-[#111827]'
            }`}
          >
            {t.navAdmin}
          </a>
          <button
            type="button"
            onClick={toggleLocale}
            aria-label={t.langToggleAria}
            className="whitespace-nowrap shrink-0 py-1 text-slate-600 hover:text-[#14532D] transition-colors border-b-2 border-transparent hover:border-slate-300 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#14532D]"
          >
            {t.langToggleLabel}
          </button>
        </nav>

        {/* Zone 3: Single primary action button (+ mobile menu trigger on narrow screens) */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenAsk}
            className="rounded-md bg-[#14532D] px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-medium text-white transition-colors hover:bg-[#166534] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14532D]"
          >
            {t.askQuestion}
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex md:hidden items-center justify-center rounded-md border border-slate-200 p-2 text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            {mobileMenuOpen ? (
              <X className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Menu className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Compact mobile navigation drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-slate-100 bg-white px-4 py-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 text-sm font-medium text-slate-700">
            <div className="flex items-center gap-5">
              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  handleNav('/');
                }}
                aria-current={isFeed ? 'page' : undefined}
                className={isFeed ? 'font-semibold text-[#14532D]' : 'hover:text-[#111827]'}
              >
                {t.navFeed}
              </a>
              <a
                href="/promote"
                onClick={(e) => {
                  e.preventDefault();
                  handleNav('/promote');
                }}
                aria-current={isPromote ? 'page' : undefined}
                className={isPromote ? 'font-semibold text-[#14532D]' : 'hover:text-[#111827]'}
              >
                {t.navAdvertise}
              </a>
              <a
                href="/admin"
                onClick={(e) => {
                  e.preventDefault();
                  handleNav('/admin');
                }}
                aria-current={isAdmin ? 'page' : undefined}
                className={isAdmin ? 'font-semibold text-[#14532D]' : 'hover:text-[#111827]'}
              >
                {t.navAdmin}
              </a>
            </div>
            <button
              type="button"
              onClick={() => {
                toggleLocale();
                setMobileMenuOpen(false);
              }}
              aria-label={t.langToggleAria}
              className="text-xs font-semibold text-[#14532D] cursor-pointer"
            >
              {t.langToggleLabel}
            </button>
          </div>
        </nav>
      )}
    </header>
  );
}
