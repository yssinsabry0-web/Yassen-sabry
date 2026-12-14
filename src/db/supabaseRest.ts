/**
 * Lightweight, zero-dependency server-side Supabase PostgREST client.
 * Used automatically when SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY are configured
 * without direct SQL_HOST/SQL_USER/SQL_PASSWORD/SQL_DB_NAME pooler variables.
 */

export interface SupabaseConfig {
  url: string;
  serviceRoleKey: string;
}

export function getSupabaseConfig(
  env: Record<string, string | undefined> = process.env,
): SupabaseConfig {
  const rawUrl = env['SUPABASE_URL']?.trim();
  const serviceRoleKey = env['SUPABASE_SERVICE_ROLE_KEY']?.trim();
  if (!rawUrl || !serviceRoleKey) {
    throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required.');
  }
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('SUPABASE_URL must use http or https.');
  }
  return {
    url: `${parsed.origin}${parsed.pathname.replace(/\/+$/, '')}`,
    serviceRoleKey,
  };
}

export function encodeFilterEq(value: string | number | boolean): string {
  return `eq.${String(value)}`;
}

interface RestRequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  query?: Record<string, string>;
  body?: unknown;
  prefer?: string;
}

export async function supabaseRest<T>(
  table: string,
  options: RestRequestOptions = {},
): Promise<T> {
  const { url, serviceRoleKey } = getSupabaseConfig();
  const endpoint = new URL(`${url}/rest/v1/${encodeURIComponent(table)}`);

  if (options.query) {
    for (const [k, v] of Object.entries(options.query)) {
      endpoint.searchParams.set(k, v);
    }
  }

  const headers: Record<string, string> = {
    apikey: serviceRoleKey,
    Authorization: `Bearer ${serviceRoleKey}`,
    Accept: 'application/json',
  };

  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.prefer) {
    headers['Prefer'] = options.prefer;
  }

  const res = await fetch(endpoint.toString(), {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (!res.ok) {
    const errBody = await res.text().catch(() => '');
    console.error(`Supabase REST error [${options.method ?? 'GET'} ${table}]: ${res.status}`, errBody);
    throw new Error('Database request failed. Please try again shortly.');
  }

  if (res.status === 204) {
    return [] as unknown as T;
  }

  const text = await res.text();
  if (!text.trim()) {
    return [] as unknown as T;
  }
  return JSON.parse(text) as T;
}
