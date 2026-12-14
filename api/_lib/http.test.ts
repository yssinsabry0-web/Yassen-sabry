import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getSubPath,
  InvalidJsonError,
  isSameOriginMutationSafe,
  parsePositiveId,
  readJsonBody,
  type ApiRequest,
} from './http.ts';
import { buildPoolConfig, getDbConnectionMode } from '../../src/db/index.ts';
import { encodeFilterEq, getSupabaseConfig } from '../../src/db/supabaseRest.ts';

function mockReq(overrides: Partial<ApiRequest>): ApiRequest {
  return {
    method: 'GET',
    url: '/',
    headers: {},
    ...overrides,
  } as ApiRequest;
}

test('buildPoolConfig enables SSL rejectUnauthorized:false for Supabase/remote hosts, strips protocols/ports, and disables SSL for Unix sockets', () => {
  const supabaseCfg = buildPoolConfig({
    SQL_HOST: 'aws-0-eu-west-1.pooler.supabase.com',
    SQL_USER: 'postgres.projectref',
    SQL_PASSWORD: 'secret',
    SQL_DB_NAME: 'postgres',
  });
  assert.deepEqual(supabaseCfg.ssl, { rejectUnauthorized: false });
  assert.equal(supabaseCfg.port, 5432);
  assert.equal(supabaseCfg.host, 'aws-0-eu-west-1.pooler.supabase.com');

  const customPortCfg = buildPoolConfig({
    SQL_HOST: 'aws-0-eu-west-1.pooler.supabase.com',
    SQL_PORT: '6543',
    SQL_USER: 'postgres.projectref',
    SQL_PASSWORD: 'secret',
    SQL_DB_NAME: 'postgres',
  });
  assert.equal(customPortCfg.port, 6543);
  assert.deepEqual(customPortCfg.ssl, { rejectUnauthorized: false });

  const embeddedPortCfg = buildPoolConfig({
    SQL_HOST: 'https://aws-0-eu-west-1.pooler.supabase.com:6543/',
    SQL_USER: 'postgres.projectref',
    SQL_PASSWORD: 'secret',
    SQL_DB_NAME: 'postgres',
  });
  assert.equal(embeddedPortCfg.host, 'aws-0-eu-west-1.pooler.supabase.com');
  assert.equal(embeddedPortCfg.port, 6543);
  assert.deepEqual(embeddedPortCfg.ssl, { rejectUnauthorized: false });

  const unixSocketCfg = buildPoolConfig({
    SQL_HOST: '/app/cloudsql/project:region:instance',
    SQL_USER: 'app_user',
    SQL_PASSWORD: 'secret',
    SQL_DB_NAME: 'cloud_sql_development_database',
  });
  assert.equal(unixSocketCfg.ssl, false);
  assert.equal(unixSocketCfg.port, undefined);
});

test('getDbConnectionMode detects postgres, supabase-rest, and unconfigured modes cleanly', () => {
  assert.equal(
    getDbConnectionMode({
      SQL_HOST: 'aws-0-eu-west-1.pooler.supabase.com',
      SQL_USER: 'postgres.abc',
      SQL_PASSWORD: 'pw',
      SQL_DB_NAME: 'postgres',
    }),
    'postgres',
  );
  assert.equal(
    getDbConnectionMode({
      SUPABASE_URL: 'https://proj.supabase.co/',
      SUPABASE_SERVICE_ROLE_KEY: 'service-role-key-xyz',
    }),
    'supabase-rest',
  );
  assert.equal(getDbConnectionMode({}), 'unconfigured');
});

test('getSupabaseConfig and encodeFilterEq sanitize Supabase REST URLs and filter values', () => {
  const cfg = getSupabaseConfig({
    SUPABASE_URL: 'https://proj.supabase.co///',
    SUPABASE_SERVICE_ROLE_KEY: 'srk_123',
  });
  assert.deepEqual(cfg, {
    url: 'https://proj.supabase.co',
    serviceRoleKey: 'srk_123',
  });
  assert.throws(() => getSupabaseConfig({ SUPABASE_URL: 'https://proj.supabase.co' }));
  assert.throws(() =>
    getSupabaseConfig({
      SUPABASE_URL: 'ftp://proj.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'srk_123',
    }),
  );
  assert.equal(encodeFilterEq('First Settlement - New Cairo'), 'eq.First Settlement - New Cairo');
});

test('readJsonBody throws InvalidJsonError for malformed pre-populated string bodies', async () => {
  await assert.rejects(
    () => readJsonBody(mockReq({ method: 'POST', body: '{not-valid-json' })),
    InvalidJsonError,
  );
  assert.deepEqual(await readJsonBody(mockReq({ method: 'POST', body: '{"ok":true}' })), {
    ok: true,
  });
});

test('getSubPath resolves Vercel rewrite __path query and direct URL pathnames identically', () => {
  assert.equal(
    getSubPath(mockReq({ url: '/api/questions/42/answers' }), '/api/questions'),
    '42/answers',
  );
  assert.equal(
    getSubPath(
      mockReq({ url: '/api/questions?__path=42/answers', query: { __path: '42/answers' } }),
      '/api/questions',
    ),
    '42/answers',
  );
  assert.equal(getSubPath(mockReq({ url: '/api/questions' }), '/api/questions'), '');
  assert.equal(
    getSubPath(mockReq({ url: '/api/admin/questions/7/pin' }), '/api/admin'),
    'questions/7/pin',
  );
});

test('parsePositiveId accepts positive integers and rejects invalid values', () => {
  assert.equal(parsePositiveId('12'), 12);
  assert.equal(parsePositiveId('0'), null);
  assert.equal(parsePositiveId('-3'), null);
  assert.equal(parsePositiveId('12abc'), null);
  assert.equal(parsePositiveId(undefined), null);
});

test('isSameOriginMutationSafe allows safe methods, X-Requested-With, and matching Origin/Host', () => {
  assert.equal(isSameOriginMutationSafe(mockReq({ method: 'GET' })), true);
  assert.equal(
    isSameOriginMutationSafe(
      mockReq({ method: 'POST', headers: { 'x-requested-with': 'XMLHttpRequest' } }),
    ),
    true,
  );
  assert.equal(
    isSameOriginMutationSafe(
      mockReq({
        method: 'DELETE',
        headers: {
          origin: 'https://neighborknow.vercel.app',
          'x-forwarded-host': 'neighborknow.vercel.app, internal.proxy',
        },
      }),
    ),
    true,
  );
  assert.equal(
    isSameOriginMutationSafe(
      mockReq({
        method: 'DELETE',
        headers: { origin: 'https://evil.example', host: 'neighborknow.vercel.app' },
      }),
    ),
    false,
  );
});
