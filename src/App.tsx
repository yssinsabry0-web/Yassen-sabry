import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, logOut, signInWithGoogle } from './lib/firebase.ts';
import { fetchFeed, syncFirebaseAccount } from './lib/api.ts';
import { getSavedNeighborProfile, saveNeighborProfile } from './lib/clientId.ts';
import { LocaleProvider, useLocale } from './components/LocaleContext.tsx';
import { Header, type AppRoute } from './components/Header.tsx';
import { FeedPage } from './components/FeedPage.tsx';
import { PromotePage } from './components/PromotePage.tsx';
import { AdminPage } from './components/AdminPage.tsx';
import { AskQuestionModal } from './components/AskQuestionModal.tsx';
import {
  DEFAULT_NEIGHBORHOOD_NAME,
  FALLBACK_NEIGHBORHOODS,
  type AnswerItem,
  type CommunityStats,
  type NeighborhoodItem,
  type QuestionItem,
  type SponsorItem,
} from './types.ts';

function normalizePath(pathname: string): AppRoute {
  if (pathname.startsWith('/promote')) return '/promote';
  if (pathname.startsWith('/admin/login')) return '/admin/login';
  if (pathname.startsWith('/admin')) return '/admin';
  return '/';
}

function NeighborKnowShell() {
  const { t } = useLocale();
  const [route, setRoute] = useState<AppRoute>(() => normalizePath(window.location.pathname));
  const [askModalOpen, setAskModalOpen] = useState(false);

  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [sponsors, setSponsors] = useState<SponsorItem[]>([]);
  const [neighborhoods, setNeighborhoods] = useState<NeighborhoodItem[]>([]);
  const [defaultNeighborhoodName, setDefaultNeighborhoodName] = useState<string>(
    DEFAULT_NEIGHBORHOOD_NAME,
  );
  const [stats, setStats] = useState<CommunityStats>({
    totalQuestions: 0,
    totalAnswers: 0,
    verifiedNeighbors: 0,
    activeSponsors: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [googleUser, setGoogleUser] = useState<User | null>(null);

  const neighborhoodOptions = useMemo(() => {
    const names = new Set<string>();
    names.add(defaultNeighborhoodName || DEFAULT_NEIGHBORHOOD_NAME);
    if (neighborhoods.length > 0) {
      for (const item of neighborhoods) {
        if (item.name.trim()) names.add(item.name.trim());
      }
    } else {
      for (const fallback of FALLBACK_NEIGHBORHOODS) {
        names.add(fallback);
      }
    }
    for (const q of questions) {
      if (q.neighborhood.trim()) names.add(q.neighborhood.trim());
    }
    return Array.from(names);
  }, [defaultNeighborhoodName, neighborhoods, questions]);

  const navigate = useCallback((next: AppRoute) => {
    if (window.location.pathname !== next) {
      window.history.pushState({}, '', next);
    }
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    const onPopState = () => setRoute(normalizePath(window.location.pathname));
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const loadFeed = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchFeed();
      setQuestions(data.questions);
      setSponsors(data.sponsors);
      setStats(data.stats);
      if (Array.isArray(data.neighborhoods) && data.neighborhoods.length > 0) {
        setNeighborhoods(data.neighborhoods);
      }
      if (data.defaultNeighborhood?.name) {
        setDefaultNeighborhoodName(data.defaultNeighborhood.name);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t.errorGeneric);
    } finally {
      setLoading(false);
    }
  }, [t.errorGeneric]);

  useEffect(() => {
    void loadFeed();
  }, [loadFeed]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setGoogleUser(user);
      if (user) {
        try {
          const saved = getSavedNeighborProfile();
          const synced = await syncFirebaseAccount({
            displayName: user.displayName,
            neighborhood: saved.neighborhood,
            residentYears: saved.residentYears,
          });
          if (synced.neighbor.name) {
            saveNeighborProfile({
              name: synced.neighbor.name,
              neighborhood: synced.neighbor.neighborhood,
              residentYears: synced.neighbor.residentYears,
            });
          }
        } catch {
          // Keep browsing even if sync fails
        }
      }
    });
    return () => unsub();
  }, []);

  const handleGoogleSignIn = async () => {
    try {
      await signInWithGoogle();
    } catch {
      // User closed popup or auth blocked
    }
  };

  const handleGoogleSignOut = async () => {
    try {
      await logOut();
    } catch {
      // Ignore signout error
    }
  };

  const handleQuestionCreated = (created: QuestionItem) => {
    setQuestions((prev) => [created, ...prev]);
    setStats((prev) => ({ ...prev, totalQuestions: prev.totalQuestions + 1 }));
    if (route !== '/') {
      navigate('/');
    }
  };

  const handleAnswerAdded = (questionId: number, answer: AnswerItem) => {
    setQuestions((prev) =>
      prev.map((q) => (q.id === questionId ? { ...q, answers: [...q.answers, answer] } : q)),
    );
    setStats((prev) => ({ ...prev, totalAnswers: prev.totalAnswers + 1 }));
  };

  const handleHelpfulUpdated = (
    questionId: number,
    answerId: number,
    helpfulCount: number,
    hasVotedHelpful: boolean,
  ) => {
    setQuestions((prev) =>
      prev.map((q) =>
        q.id === questionId
          ? {
              ...q,
              answers: q.answers.map((a) =>
                a.id === answerId ? { ...a, helpfulCount, hasVotedHelpful } : a,
              ),
            }
          : q,
      ),
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FA] text-[#111827]">
      <Header
        currentRoute={route}
        onNavigate={navigate}
        onOpenAsk={() => setAskModalOpen(true)}
      />

      <div className="flex-1">
        {route === '/promote' ? (
          <PromotePage
            neighborhoodOptions={neighborhoodOptions}
            defaultNeighborhoodName={defaultNeighborhoodName}
            onBackToFeed={() => navigate('/')}
          />
        ) : route === '/admin' || route === '/admin/login' ? (
          <AdminPage
            neighborhoodOptions={neighborhoodOptions}
            defaultNeighborhoodName={defaultNeighborhoodName}
            googleUser={
              googleUser
                ? { email: googleUser.email, displayName: googleUser.displayName }
                : null
            }
            onGoogleSignIn={handleGoogleSignIn}
            onGoogleSignOut={handleGoogleSignOut}
            onDataChanged={() => void loadFeed()}
          />
        ) : (
          <FeedPage
            questions={questions}
            sponsors={sponsors}
            stats={stats}
            neighborhoodOptions={neighborhoodOptions}
            defaultNeighborhoodName={defaultNeighborhoodName}
            loading={loading}
            error={error}
            googleUser={
              googleUser
                ? { email: googleUser.email, displayName: googleUser.displayName }
                : null
            }
            onRetry={() => void loadFeed()}
            onPromoteClick={() => navigate('/promote')}
            onGoogleSignIn={() => void handleGoogleSignIn()}
            onGoogleSignOut={() => void handleGoogleSignOut()}
            onAnswerAdded={handleAnswerAdded}
            onHelpfulUpdated={handleHelpfulUpdated}
          />
        )}
      </div>

      <footer className="mt-16 border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1160px] flex-wrap items-center justify-between gap-4 px-4 py-6 text-xs text-slate-500 sm:px-6">
          <p>{t.footerCopy}</p>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="hover:text-[#111827] cursor-pointer"
            >
              {t.navFeed}
            </button>
            <button
              type="button"
              onClick={() => navigate('/promote')}
              className="hover:text-[#111827] cursor-pointer"
            >
              {t.navAdvertise}
            </button>
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className="hover:text-[#111827] cursor-pointer"
            >
              {t.navAdmin}
            </button>
          </div>
        </div>
      </footer>

      <AskQuestionModal
        open={askModalOpen}
        neighborhoodOptions={neighborhoodOptions}
        defaultNeighborhoodName={defaultNeighborhoodName}
        defaultAuthorName={googleUser?.displayName ?? undefined}
        onClose={() => setAskModalOpen(false)}
        onCreated={handleQuestionCreated}
      />
    </div>
  );
}

export default function App() {
  return (
    <LocaleProvider>
      <NeighborKnowShell />
    </LocaleProvider>
  );
}
