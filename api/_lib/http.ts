import type { IncomingMessage, ServerResponse } from 'node:http';

export interface ApiRequest extends IncomingMessage {
  body?: unknown;
  query?: Record<string, string | string[] | undefined>;
}

export type ApiResponse = ServerResponse;

const MAX_BODY_BYTES = 256 * 1024;

export function getHeader(req: ApiRequest, name: string): string | undefined {
  const value = req.headers[name.toLowerCase()];
  if (Array.isArray(value)) return value[0];
  return typeof value === 'string' ? value : undefined;
}

export function sendJson(
  res: ApiResponse,
  status: number,
  payload: unknown,
  extraHeaders?: Record<string, string | string[]>,
): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (extraHeaders) {
    for (const [key, val] of Object.entries(extraHeaders)) {
      res.setHeader(key, val);
    }
  }
  res.end(JSON.stringify(payload));
}

export function methodNotAllowed(res: ApiResponse, allowed: string[]): void {
  res.setHeader('Allow', allowed.join(', '));
  sendJson(res, 405, { error: 'Method not allowed.' });
}

export async function readJsonBody(req: ApiRequest): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return Array.isArray(req.body) ? {} : (req.body as Record<string, unknown>);
  }
  if (typeof req.body === 'string') {
    const trimmed = req.body.trim();
    if (!trimmed) return {};
    try {
      const parsed = JSON.parse(trimmed);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : {};
    } catch {
      throw new InvalidJsonError('Invalid JSON request body.');
    }
  }
  if (Buffer.isBuffer(req.body)) {
    const text = req.body.toString('utf8').trim();
    if (!text) return {};
    try {
      const parsed = JSON.parse(text);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : {};
    } catch {
      throw new InvalidJsonError('Invalid JSON request body.');
    }
  }

  const chunks: Buffer[] = [];
  let totalBytes = 0;

  for await (const chunk of req) {
    const buf = typeof chunk === 'string' ? Buffer.from(chunk, 'utf8') : (chunk as Buffer);
    totalBytes += buf.length;
    if (totalBytes > MAX_BODY_BYTES) {
      throw new BodyTooLargeError('Request payload is too large.');
    }
    chunks.push(buf);
  }

  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};

  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    throw new InvalidJsonError('Invalid JSON request body.');
  }
}

export class BodyTooLargeError extends Error {}
export class InvalidJsonError extends Error {}

export function getSubPath(req: ApiRequest, basePrefix: string): string {
  const queryPath = req.query?.['__path'];
  if (typeof queryPath === 'string') {
    return queryPath.replace(/^\/+|\/+$/g, '');
  }
  if (Array.isArray(queryPath) && queryPath.length > 0) {
    return queryPath.join('/').replace(/^\/+|\/+$/g, '');
  }

  const url = new URL(req.url || '/', 'http://localhost');
  const fromSearch = url.searchParams.get('__path');
  if (fromSearch) {
    return fromSearch.replace(/^\/+|\/+$/g, '');
  }

  const normalizedPrefix = basePrefix.replace(/\/+$/, '');
  const pathname = url.pathname.replace(/\/+$/, '');
  if (pathname === normalizedPrefix) return '';
  if (pathname.startsWith(`${normalizedPrefix}/`)) {
    return pathname.slice(normalizedPrefix.length + 1);
  }
  return '';
}

export function parsePositiveId(raw: string | undefined): number | null {
  if (!raw) return null;
  if (!/^\d+$/.test(raw)) return null;
  const num = Number(raw);
  if (!Number.isSafeInteger(num) || num <= 0) return null;
  return num;
}

export function isSameOriginMutationSafe(req: ApiRequest): boolean {
  const method = (req.method || 'GET').toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return true;
  }
  if (getHeader(req, 'x-requested-with') === 'XMLHttpRequest') {
    return true;
  }
  const origin = getHeader(req, 'origin');
  const rawHost = getHeader(req, 'x-forwarded-host') || getHeader(req, 'host');
  const host = rawHost?.split(',')[0]?.trim();
  if (origin && host) {
    try {
      return new URL(origin).host === host;
    } catch {
      return false;
    }
  }
  return false;
}
