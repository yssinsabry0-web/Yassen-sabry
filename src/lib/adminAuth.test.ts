import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAdminCookieHeader,
  createAdminSessionToken,
  hashPassword,
  parseCookieHeader,
  resolveSigningSecret,
  verifyAdminSessionToken,
  verifyHashedPassword,
  verifyPlaintextSecret,
} from './adminAuth.ts';

test('scrypt password hashing verifies matching password and rejects wrong password', () => {
  const hash = hashPassword('maple-street-2026!');
  assert.ok(hash.startsWith('scrypt:'));
  assert.equal(verifyHashedPassword('maple-street-2026!', hash), true);
  assert.equal(verifyHashedPassword('wrong-password', hash), false);
});

test('constant-time plaintext verification checks equality safely', () => {
  assert.equal(verifyPlaintextSecret('secret123', 'secret123'), true);
  assert.equal(verifyPlaintextSecret('secret123', 'secret124'), false);
  assert.equal(verifyPlaintextSecret('short', 'much-longer-secret'), false);
});

test('resolveSigningSecret prefers ADMIN_SECRET and deterministically derives from ADMIN_PASSWORD when unset', () => {
  const explicit = resolveSigningSecret({
    ADMIN_SECRET: 'explicit-admin-secret-value-1234',
    ADMIN_PASSWORD: 'my-password',
  });
  assert.equal(explicit, 'explicit-admin-secret-value-1234');

  const derivedA = resolveSigningSecret({ ADMIN_PASSWORD: 'shared-admin-passphrase' });
  const derivedB = resolveSigningSecret({ ADMIN_PASSWORD: 'shared-admin-passphrase' });
  const derivedDifferent = resolveSigningSecret({ ADMIN_PASSWORD: 'different-passphrase' });
  assert.equal(derivedA, derivedB);
  assert.notEqual(derivedA, derivedDifferent);
});

test('signed admin session tokens verify when fresh, fail when tampered or expired', () => {
  const now = 1_700_000_000_000;
  const token = createAdminSessionToken('solo-admin', now);

  const valid = verifyAdminSessionToken(token, now + 1000);
  assert.equal(valid.valid, true);
  assert.equal(valid.subject, 'solo-admin');

  const tampered = `${token.slice(0, -3)}xxx`;
  assert.equal(verifyAdminSessionToken(tampered, now + 1000).valid, false);

  const expired = verifyAdminSessionToken(token, now + 1000 * 60 * 60 * 24);
  assert.equal(expired.valid, false);
});

test('cookie header builder sets HttpOnly, Secure, SameSite=None, Partitioned and parses cleanly', () => {
  const token = createAdminSessionToken('admin');
  const header = buildAdminCookieHeader(token);
  assert.ok(header.includes('HttpOnly'));
  assert.ok(header.includes('Secure'));
  assert.ok(header.includes('SameSite=None'));
  assert.ok(header.includes('Partitioned'));

  const parsed = parseCookieHeader(`other=1; nk_admin_session=${encodeURIComponent(token)}`);
  assert.equal(parsed['nk_admin_session'], token);
});
