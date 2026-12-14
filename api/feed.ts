import { getFeedData } from '../src/db/repository.ts';
import {
  getHeader,
  methodNotAllowed,
  sendJson,
  type ApiRequest,
  type ApiResponse,
} from './_lib/http.ts';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if ((req.method || 'GET').toUpperCase() !== 'GET') {
    methodNotAllowed(res, ['GET']);
    return;
  }

  try {
    const rawClientId = getHeader(req, 'x-client-id');
    const clientId = rawClientId ? rawClientId.trim().slice(0, 100) : undefined;
    const data = await getFeedData(clientId);
    sendJson(res, 200, data);
  } catch (error) {
    console.error('GET /api/feed error:', error);
    sendJson(res, 500, { error: 'Could not load neighborhood feed.' });
  }
}
