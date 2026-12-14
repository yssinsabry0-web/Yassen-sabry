import { auth } from './firebase.ts';
import { getOrCreateClientId } from './clientId.ts';
import type {
  AdminStatus,
  AnswerItem,
  CategoryKey,
  CommunityStats,
  NeighborhoodItem,
  NeighborSummary,
  QuestionItem,
  SponsorInquiryItem,
  SponsorItem,
} from '../types.ts';

async function buildHeaders(extra: Record<string, string> = {}, includeAuth = true): Promise<Headers> {
  const headers = new Headers(extra);
  headers.set('X-Client-Id', getOrCreateClientId());
  if (includeAuth) {
    try {
      await auth.authStateReady();
      if (auth.currentUser) {
        const token = await auth.currentUser.getIdToken();
        headers.set('Authorization', `Bearer ${token}`);
      }
    } catch {
      // Proceed without auth header if Firebase auth isn't active
    }
  }
  return headers;
}

async function parseJsonOrThrow<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as {
    error?: string;
    errors?: Record<string, string>;
  };
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`) as Error & {
      status?: number;
      fieldErrors?: Record<string, string>;
    };
    err.status = res.status;
    err.fieldErrors = data.errors;
    throw err;
  }
  return data as T;
}

export async function fetchNeighborhoods(): Promise<{
  neighborhoods: NeighborhoodItem[];
  defaultNeighborhood: NeighborhoodItem;
}> {
  const headers = await buildHeaders({}, false);
  const res = await fetch('/api/neighborhoods', { headers, credentials: 'include' });
  return parseJsonOrThrow(res);
}

export async function fetchFeed(): Promise<{
  questions: QuestionItem[];
  sponsors: SponsorItem[];
  neighborhoods: NeighborhoodItem[];
  defaultNeighborhood: NeighborhoodItem;
  stats: CommunityStats;
}> {
  const headers = await buildHeaders({}, false);
  const res = await fetch('/api/feed', { headers, credentials: 'include' });
  return parseJsonOrThrow(res);
}

export async function syncFirebaseAccount(payload: {
  displayName?: string | null;
  neighborhood?: string;
  residentYears?: number;
}) {
  const headers = await buildHeaders({ 'Content-Type': 'application/json' }, true);
  const res = await fetch('/api/auth/sync', {
    method: 'POST',
    headers,
    credentials: 'include',
    body: JSON.stringify({
      ...payload,
      clientId: getOrCreateClientId(),
    }),
  });
  return parseJsonOrThrow<{
    user: { id: number; email: string; displayName: string | null; isVerified: boolean; isAdminEmail: boolean };
    neighbor: { id: number; name: string; neighborhood: string; residentYears: number; isVerified: boolean };
  }>(res);
}

export async function postQuestion(payload: {
  title: string;
  body: string;
  category: CategoryKey;
  authorName: string;
  neighborhood: string;
  residentYears: number;
}): Promise<{ question: QuestionItem }> {
  const headers = await buildHeaders({ 'Content-Type': 'application/json' }, true);
  const res = await fetch('/api/questions', {
    method: 'POST',
    headers,
    credentials: 'include',
    body: JSON.stringify({ ...payload, clientId: getOrCreateClientId() }),
  });
  return parseJsonOrThrow(res);
}

export async function postAnswer(
  questionId: number,
  payload: {
    body: string;
    authorName: string;
    neighborhood: string;
    residentYears: number;
  },
): Promise<{ answer: AnswerItem }> {
  const headers = await buildHeaders({ 'Content-Type': 'application/json' }, true);
  const res = await fetch(`/api/questions/${questionId}/answers`, {
    method: 'POST',
    headers,
    credentials: 'include',
    body: JSON.stringify({ ...payload, clientId: getOrCreateClientId() }),
  });
  return parseJsonOrThrow(res);
}

export async function toggleAnswerHelpful(answerId: number): Promise<{
  answerId: number;
  helpfulCount: number;
  hasVotedHelpful: boolean;
}> {
  const headers = await buildHeaders({ 'Content-Type': 'application/json' }, false);
  const res = await fetch(`/api/answers/${answerId}/helpful`, {
    method: 'POST',
    headers,
    credentials: 'include',
    body: JSON.stringify({ clientId: getOrCreateClientId() }),
  });
  return parseJsonOrThrow(res);
}

export async function submitSponsorInquiry(payload: {
  businessName: string;
  contactName: string;
  email: string;
  phone?: string;
  category: CategoryKey;
  neighborhood: string;
  websiteUrl?: string;
  message: string;
}): Promise<{ inquiry: SponsorInquiryItem }> {
  const headers = await buildHeaders({ 'Content-Type': 'application/json' }, false);
  const res = await fetch('/api/sponsor-inquiries', {
    method: 'POST',
    headers,
    credentials: 'include',
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res);
}

// Admin API helpers
export async function getAdminStatus(): Promise<AdminStatus> {
  const headers = await buildHeaders({}, true);
  const res = await fetch('/api/admin/status', { headers, credentials: 'include' });
  return parseJsonOrThrow(res);
}

export async function setupAdminPassphrase(passphrase: string): Promise<{ authenticated: boolean }> {
  const headers = await buildHeaders(
    { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
    false,
  );
  const res = await fetch('/api/admin/setup', {
    method: 'POST',
    headers,
    credentials: 'include',
    body: JSON.stringify({ passphrase }),
  });
  return parseJsonOrThrow(res);
}

export async function loginAdminPassphrase(passphrase: string): Promise<{ authenticated: boolean }> {
  const headers = await buildHeaders(
    { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
    false,
  );
  const res = await fetch('/api/admin/login', {
    method: 'POST',
    headers,
    credentials: 'include',
    body: JSON.stringify({ passphrase }),
  });
  return parseJsonOrThrow(res);
}

export async function logoutAdmin(): Promise<void> {
  const headers = await buildHeaders({ 'X-Requested-With': 'XMLHttpRequest' }, false);
  await fetch('/api/admin/logout', { method: 'POST', headers, credentials: 'include' });
}

export async function fetchAdminOverview(): Promise<{
  questions: QuestionItem[];
  neighbors: NeighborSummary[];
  sponsors: SponsorItem[];
  inquiries: SponsorInquiryItem[];
  neighborhoods: NeighborhoodItem[];
}> {
  const headers = await buildHeaders({}, true);
  const res = await fetch('/api/admin/overview', { headers, credentials: 'include' });
  return parseJsonOrThrow(res);
}

export async function patchQuestionPin(id: number, isPinned: boolean) {
  const headers = await buildHeaders(
    { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
    true,
  );
  const res = await fetch(`/api/admin/questions/${id}/pin`, {
    method: 'PATCH',
    headers,
    credentials: 'include',
    body: JSON.stringify({ isPinned }),
  });
  return parseJsonOrThrow<{ id: number; isPinned: boolean }>(res);
}

export async function removeQuestion(id: number) {
  const headers = await buildHeaders({ 'X-Requested-With': 'XMLHttpRequest' }, true);
  const res = await fetch(`/api/admin/questions/${id}`, {
    method: 'DELETE',
    headers,
    credentials: 'include',
  });
  return parseJsonOrThrow<{ deleted: boolean; id: number }>(res);
}

export async function removeAnswer(id: number) {
  const headers = await buildHeaders({ 'X-Requested-With': 'XMLHttpRequest' }, true);
  const res = await fetch(`/api/admin/answers/${id}`, {
    method: 'DELETE',
    headers,
    credentials: 'include',
  });
  return parseJsonOrThrow<{ deleted: boolean; id: number }>(res);
}

export async function patchNeighborVerify(id: number, isVerified: boolean) {
  const headers = await buildHeaders(
    { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
    true,
  );
  const res = await fetch(`/api/admin/neighbors/${id}/verify`, {
    method: 'PATCH',
    headers,
    credentials: 'include',
    body: JSON.stringify({ isVerified }),
  });
  return parseJsonOrThrow<{ id: number; isVerified: boolean }>(res);
}

export async function addSponsor(payload: {
  businessName: string;
  category: CategoryKey;
  tagline: string;
  description: string;
  offerText?: string;
  websiteUrl?: string;
  phone?: string;
  neighborhood: string;
}) {
  const headers = await buildHeaders(
    { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
    true,
  );
  const res = await fetch('/api/admin/sponsors', {
    method: 'POST',
    headers,
    credentials: 'include',
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow<{ sponsor: SponsorItem }>(res);
}

export async function patchSponsorActive(id: number, isActive: boolean) {
  const headers = await buildHeaders(
    { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
    true,
  );
  const res = await fetch(`/api/admin/sponsors/${id}/active`, {
    method: 'PATCH',
    headers,
    credentials: 'include',
    body: JSON.stringify({ isActive }),
  });
  return parseJsonOrThrow<{ id: number; isActive: boolean }>(res);
}

export async function removeSponsor(id: number) {
  const headers = await buildHeaders({ 'X-Requested-With': 'XMLHttpRequest' }, true);
  const res = await fetch(`/api/admin/sponsors/${id}`, {
    method: 'DELETE',
    headers,
    credentials: 'include',
  });
  return parseJsonOrThrow<{ deleted: boolean; id: number }>(res);
}

export async function patchInquiryStatus(id: number, status: SponsorInquiryItem['status']) {
  const headers = await buildHeaders(
    { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
    true,
  );
  const res = await fetch(`/api/admin/inquiries/${id}/status`, {
    method: 'PATCH',
    headers,
    credentials: 'include',
    body: JSON.stringify({ status }),
  });
  return parseJsonOrThrow<{ id: number; status: SponsorInquiryItem['status'] }>(res);
}

export async function approveInquiry(id: number) {
  const headers = await buildHeaders({ 'X-Requested-With': 'XMLHttpRequest' }, true);
  const res = await fetch(`/api/admin/inquiries/${id}/approve`, {
    method: 'POST',
    headers,
    credentials: 'include',
  });
  return parseJsonOrThrow<{ sponsor: SponsorItem }>(res);
}
