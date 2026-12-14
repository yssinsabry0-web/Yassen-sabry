import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool, type PoolConfig } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

export type DbConnectionMode = 'postgres' | 'supabase-rest' | 'unconfigured';

export function hasPostgresPoolEnv(env: Record<string, string | undefined>): boolean {
  return Boolean(
    env['SQL_HOST']?.trim() &&
      env['SQL_USER']?.trim() &&
      env['SQL_PASSWORD']?.trim() &&
      env['SQL_DB_NAME']?.trim(),
  );
}

export function hasSupabaseRestEnv(env: Record<string, string | undefined>): boolean {
  return Boolean(env['SUPABASE_URL']?.trim() && env['SUPABASE_SERVICE_ROLE_KEY']?.trim());
}

export function getDbConnectionMode(
  env: Record<string, string | undefined> = process.env,
): DbConnectionMode {
  if (hasPostgresPoolEnv(env)) return 'postgres';
  if (hasSupabaseRestEnv(env)) return 'supabase-rest';
  return 'unconfigured';
}

export function buildPoolConfig(env: Record<string, string | undefined>): PoolConfig {
  let host = env['SQL_HOST']?.trim() || '';
  const isUnixSocket = host.startsWith('/');
  let embeddedPort: number | undefined;

  if (!isUnixSocket && host) {
    // Strip accidental protocol prefix or trailing slash if pasted from a dashboard
    host = host.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
    const colonIdx = host.lastIndexOf(':');
    if (colonIdx > 0) {
      const candidatePort = Number(host.slice(colonIdx + 1));
      if (Number.isInteger(candidatePort) && candidatePort > 0 && candidatePort <= 65535) {
        embeddedPort = candidatePort;
        host = host.slice(0, colonIdx);
      }
    }
  }

  const envPort = env['SQL_PORT'] ? Number(env['SQL_PORT']) : undefined;
  const port =
    envPort && Number.isFinite(envPort) && envPort > 0
      ? envPort
      : embeddedPort ?? 5432;

  return {
    host,
    ...(isUnixSocket ? {} : { port }),
    user: env['SQL_USER']?.trim(),
    password: env['SQL_PASSWORD'],
    database: env['SQL_DB_NAME']?.trim(),
    ssl: isUnixSocket ? false : { rejectUnauthorized: false },
    max: 10,
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: 15000,
  };
}

export const createPool = () => {
  if (!global._postgresPool) {
    global._postgresPool = new Pool(buildPoolConfig(process.env));

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

export function getDb() {
  return drizzle(createPool(), { schema });
}

export const db = new Proxy({} as ReturnType<typeof drizzle<typeof schema>>, {
  get(_target, prop, receiver) {
    const instance = getDb();
    const value = Reflect.get(instance, prop, receiver);
    return typeof value === 'function' ? value.bind(instance) : value;
  },
});
