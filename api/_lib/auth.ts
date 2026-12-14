import type { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../../src/lib/firebase-admin.ts';
import {
  getAdminCookieName,
  parseCookieHeader,
  verifyAdminSessionToken,
} from '../../src/lib/adminAuth.ts';
import { getHeader, isSameOriginMutationSafe, sendJson, type ApiRequest, type ApiResponse } from './http.ts';

const DEFAULT_OWNER_ADMIN_EMAIL = 'yssinsabry0@gmail.com';

export function getAllowedAdminEmails(): Set<string> {
  const configured = process.env['ADMIN_EMAIL']?.trim();
  const list = configured
    ? configured
        .split(',')
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean)
    : [DEFAULT_OWNER_ADMIN_EMAIL];
  return new Set(list);
}

export function getConfiguredAdminPassword(): string | null {
  const pw = process.env['ADMIN_PASSWORD']?.trim();
  return pw && pw.length > 0 ? pw : null;
}

export async function verifyOptionalFirebaseUser(req: ApiRequest): Promise<DecodedIdToken | null> {
  const authHeader = getHeader(req, 'authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) return null;
  try {
    return await adminAuth.verifyIdToken(token);
  } catch {
    return null;
  }
}

export async function requireFirebaseUser(
  req: ApiRequest,
  res: ApiResponse,
): Promise<DecodedIdToken | null> {
  const authHeader = getHeader(req, 'authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    sendJson(res, 401, { error: 'Unauthorized: Missing token' });
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    sendJson(res, 401, { error: 'Unauthorized: Empty token' });
    return null;
  }
  try {
    return await adminAuth.verifyIdToken(token);
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    sendJson(res, 401, { error: 'Unauthorized: Invalid token' });
    return null;
  }
}

export async function resolveAdminSession(req: ApiRequest): Promise<{
  authenticated: boolean;
  method: 'cookie' | 'firebase' | null;
  adminEmail?: string | null;
}> {
  const cookies = parseCookieHeader(getHeader(req, 'cookie'));
  const cookieToken = cookies[getAdminCookieName()];
  if (cookieToken) {
    const verified = verifyAdminSessionToken(cookieToken);
    if (verified.valid) {
      return { authenticated: true, method: 'cookie', adminEmail: null };
    }
  }

  const firebaseUser = await verifyOptionalFirebaseUser(req);
  const email = firebaseUser?.email?.toLowerCase();
  if (email && getAllowedAdminEmails().has(email)) {
    return { authenticated: true, method: 'firebase', adminEmail: email };
  }

  return { authenticated: false, method: null, adminEmail: null };
}

export async function requireAdminSession(
  req: ApiRequest,
  res: ApiResponse,
): Promise<boolean> {
  const session = await resolveAdminSession(req);
  if (!session.authenticated) {
    sendJson(res, 401, { error: 'Admin authentication required.' });
    return false;
  }
  if (session.method === 'cookie' && !isSameOriginMutationSafe(req)) {
    sendJson(res, 403, { error: 'Cross-site request rejected.' });
    return false;
  }
  return true;
}
