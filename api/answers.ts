import { toggleHelpfulVote } from '../src/db/repository.ts';
import {
  BodyTooLargeError,
  getHeader,
  getSubPath,
  InvalidJsonError,
  methodNotAllowed,
  parsePositiveId,
  readJsonBody,
  sendJson,
  type ApiRequest,
  type ApiResponse,
} from './_lib/http.ts';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  const method = (req.method || 'GET').toUpperCase();
  if (method !== 'POST') {
    methodNotAllowed(res, ['POST']);
    return;
  }

  const subPath = getSubPath(req, '/api/answers');
  const segments = subPath.split('/');
  if (segments.length !== 2 || segments[1] !== 'helpful') {
    sendJson(res, 404, { error: 'Not found.' });
    return;
  }

  const answerId = parsePositiveId(segments[0]);
  if (!answerId) {
    sendJson(res, 400, { error: 'Invalid answer ID.' });
    return;
  }

  try {
    const body = await readJsonBody(req);
    const bodyClientId =
      typeof body['clientId'] === 'string' && body['clientId'].trim().length >= 8
        ? body['clientId'].trim().slice(0, 100)
        : null;
    const headerClientId = getHeader(req, 'x-client-id');
    const resolvedHeaderId =
      headerClientId && headerClientId.trim().length >= 8
        ? headerClientId.trim().slice(0, 100)
        : null;

    const clientId = bodyClientId || resolvedHeaderId;
    if (!clientId) {
      sendJson(res, 400, { error: 'Missing client identifier.' });
      return;
    }

    const result = await toggleHelpfulVote({ answerId, clientId });
    if (!result) {
      sendJson(res, 404, { error: 'Answer not found.' });
      return;
    }

    sendJson(res, 200, result);
  } catch (error) {
    if (error instanceof BodyTooLargeError) {
      sendJson(res, 413, { error: error.message });
      return;
    }
    if (error instanceof InvalidJsonError) {
      sendJson(res, 400, { error: error.message });
      return;
    }
    console.error('POST /api/answers/:id/helpful error:', error);
    sendJson(res, 500, { error: 'Could not record helpful vote.' });
  }
}
