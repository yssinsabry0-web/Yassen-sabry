import crypto from 'node:crypto';

const COOKIE_NAME = 'nk_admin_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

// In-memory fallback signing key when neither ADMIN_SECRET nor ADMIN_PASSWORD is set via env.
let ephemeralSigningKey: string | null = null;

export function resolveSigningSecret(env: Record<string, string | undefined> = process.env): string {
  const configured = env['ADMIN_SECRET']?.trim();
  if (configured && configured.length >= 16) {
    return configured;
  }
  // On serverless platforms like Vercel, deriving a deterministic HMAC key from ADMIN_PASSWORD
  // prevents random per-instance cold-start secrets from invalidating valid admin cookies.
  const adminPassword = env['ADMIN_PASSWORD']?.trim();
  if (adminPassword && adminPassword.length > 0) {
    return crypto
      .createHmac('sha256', 'neighborknow-admin-session-v1')
      .update(adminPassword)
      .digest('hex');
  }
  if (!ephemeralSigningKey) {
    ephemeralSigningKey = crypto.randomBytes(32).toString('hex');
  }
  return ephemeralSigningKey;
}

export function getAdminCookieName(): string {
  return COOKIE_NAME;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyHashedPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function verifyPlaintextSecret(candidate: string, expected: string): boolean {
  const a = Buffer.from(candidate, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) {
    crypto.timingSafeEqual(Buffer.alloc(32), Buffer.alloc(32));
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

export function createAdminSessionToken(
  subject = 'admin',
  nowMs = Date.now(),
  env: Record<string, string | undefined> = process.env,
): string {
  const payload = JSON.stringify({
    sub: subject,
    iat: nowMs,
    exp: nowMs + SESSION_TTL_MS,
  });
  const encoded = Buffer.from(payload, 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', resolveSigningSecret(env))
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyAdminSessionToken(
  token: string | undefined | null,
  nowMs = Date.now(),
  env: Record<string, string | undefined> = process.env,
): { valid: boolean; subject?: string } {
  if (!token || typeof token !== 'string') return { valid: false };
  const parts = token.split('.');
  if (parts.length !== 2) return { valid: false };
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return { valid: false };

  const expectedSig = crypto
    .createHmac('sha256', resolveSigningSecret(env))
    .update(encoded)
    .digest('base64url');

  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { valid: false };
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      sub?: string;
      exp?: number;
    };
    if (typeof parsed.exp !== 'number' || parsed.exp <= nowMs) {
      return { valid: false };
    }
    return { valid: true, subject: parsed.sub ?? 'admin' };
  } catch {
    return { valid: false };
  }
}

export function parseCookieHeader(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      out[key] = decodeURIComponent(val);
    }
  }
  return out;
}

export function buildAdminCookieHeader(token: string, maxAgeSeconds = 60 * 60 * 12): string {
  return `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAgeSeconds}; HttpOnly; Secure; SameSite=None; Partitioned`;
}

export function buildClearAdminCookieHeader(): string {
  return `${COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`;
}
