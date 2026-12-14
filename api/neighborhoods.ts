import { getNeighborhoodsList } from '../src/db/repository.ts';
import {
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
    const data = await getNeighborhoodsList();
    sendJson(res, 200, data);
  } catch (error) {
    console.error('GET /api/neighborhoods error:', error);
    sendJson(res, 500, { error: 'Could not load neighborhoods.' });
  }
}
