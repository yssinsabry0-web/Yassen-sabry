import { syncFirebaseUser } from '../src/db/repository.ts';
import { getAllowedAdminEmails, requireFirebaseUser } from './_lib/auth.ts';
import {
  BodyTooLargeError,
  getSubPath,
  InvalidJsonError,
  methodNotAllowed,
  readJsonBody,
  sendJson,
  type ApiRequest,
  type ApiResponse,
} from './_lib/http.ts';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  const subPath = getSubPath(req, '/api/auth');
  const method = (req.method || 'GET').toUpperCase();

  if (subPath !== 'sync') {
    sendJson(res, 404, { error: 'Not found.' });
    return;
  }

  if (method !== 'POST') {
    methodNotAllowed(res, ['POST']);
    return;
  }

  const decoded = await requireFirebaseUser(req, res);
  if (!decoded) return;

  try {
    const body = await readJsonBody(req);
    const uid = decoded.uid;
    const email = decoded.email ?? '';
    const displayName =
      typeof body['displayName'] === 'string'
        ? body['displayName']
        : (decoded.name as string | undefined) ?? null;
    const clientId =
      typeof body['clientId'] === 'string' ? body['clientId'].slice(0, 100) : undefined;
    const neighborhood =
      typeof body['neighborhood'] === 'string' ? body['neighborhood'].slice(0, 80) : undefined;
    const residentYears =
      typeof body['residentYears'] === 'number' ? body['residentYears'] : undefined;

    const synced = await syncFirebaseUser({
      uid,
      email,
      displayName,
      clientId,
      neighborhood,
      residentYears,
    });

    const isAdminEmail = email ? getAllowedAdminEmails().has(email.toLowerCase()) : false;
    sendJson(res, 200, {
      user: {
        id: synced.user.id,
        email: synced.user.email,
        displayName: synced.user.displayName,
        isVerified: synced.neighbor.isVerified,
        isAdminEmail,
      },
      neighbor: {
        id: synced.neighbor.id,
        name: synced.neighbor.name,
        neighborhood: synced.neighbor.neighborhood,
        residentYears: synced.neighbor.residentYears,
        isVerified: synced.neighbor.isVerified,
      },
    });
  } catch (error) {
    if (error instanceof BodyTooLargeError) {
      sendJson(res, 413, { error: error.message });
      return;
    }
    if (error instanceof InvalidJsonError) {
      sendJson(res, 400, { error: error.message });
      return;
    }
    console.error('POST /api/auth/sync error:', error);
    sendJson(res, 500, { error: 'Could not sync your neighbor profile.' });
  }
}
