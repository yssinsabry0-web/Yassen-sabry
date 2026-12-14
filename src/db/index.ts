import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool, type PoolConfig } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

export function buildPoolConfig(env: Record<string, string | undefined>): PoolConfig {
  const host = env['SQL_HOST']?.trim();
  const isUnixSocket = Boolean(host && host.startsWith('/'));
  const parsedPort = env['SQL_PORT'] ? Number(env['SQL_PORT']) : 5432;
  const port = Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 5432;

  return {
    host,
    ...(isUnixSocket ? {} : { port }),
    user: env['SQL_USER'],
    password: env['SQL_PASSWORD'],
    database: env['SQL_DB_NAME'],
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

const pool = createPool();
export const db = drizzle(pool, { schema });
