import { createAnswerRecord, createQuestionRecord } from '../src/db/repository.ts';
import { validateAnswerInput, validateQuestionInput } from '../src/lib/validation.ts';
import type { CategoryKey } from '../src/types.ts';
import { verifyOptionalFirebaseUser } from './_lib/auth.ts';
import {
  BodyTooLargeError,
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
  const subPath = getSubPath(req, '/api/questions');

  if (method !== 'POST') {
    methodNotAllowed(res, ['POST']);
    return;
  }

  try {
    const body = await readJsonBody(req);
    const user = await verifyOptionalFirebaseUser(req);

    // POST /api/questions
    if (subPath === '') {
      const validation = validateQuestionInput({
        title: typeof body['title'] === 'string' ? body['title'] : undefined,
        body: typeof body['body'] === 'string' ? body['body'] : undefined,
        category: typeof body['category'] === 'string' ? body['category'] : undefined,
        authorName: typeof body['authorName'] === 'string' ? body['authorName'] : undefined,
        neighborhood: typeof body['neighborhood'] === 'string' ? body['neighborhood'] : undefined,
        residentYears: Number(body['residentYears']),
      });

      if (!validation.valid) {
        sendJson(res, 400, { error: 'Please check the form fields.', errors: validation.errors });
        return;
      }

      const rawClientId = typeof body['clientId'] === 'string' ? body['clientId'].trim() : '';
      const clientId =
        rawClientId.length >= 8
          ? rawClientId.slice(0, 100)
          : user?.uid
            ? `firebase_${user.uid}`
            : `anon_${Date.now().toString(36)}`;

      const created = await createQuestionRecord({
        clientId,
        userUid: user?.uid ?? null,
        authorName: String(body['authorName']),
        neighborhood: String(body['neighborhood']),
        residentYears: Number(body['residentYears']),
        title: String(body['title']),
        body: String(body['body']),
        category: body['category'] as CategoryKey,
      });

      sendJson(res, 201, { question: created });
      return;
    }

    // POST /api/questions/:id/answers
    const segments = subPath.split('/');
    if (segments.length === 2 && segments[1] === 'answers') {
      const questionId = parsePositiveId(segments[0]);
      if (!questionId) {
        sendJson(res, 400, { error: 'Invalid question ID.' });
        return;
      }

      const validation = validateAnswerInput({
        body: typeof body['body'] === 'string' ? body['body'] : undefined,
        authorName: typeof body['authorName'] === 'string' ? body['authorName'] : undefined,
        neighborhood: typeof body['neighborhood'] === 'string' ? body['neighborhood'] : undefined,
        residentYears: Number(body['residentYears']),
      });

      if (!validation.valid) {
        sendJson(res, 400, {
          error: 'Please check your answer details.',
          errors: validation.errors,
        });
        return;
      }

      const rawClientId = typeof body['clientId'] === 'string' ? body['clientId'].trim() : '';
      const clientId =
        rawClientId.length >= 8
          ? rawClientId.slice(0, 100)
          : user?.uid
            ? `firebase_${user.uid}`
            : `anon_${Date.now().toString(36)}`;

      const created = await createAnswerRecord({
        questionId,
        clientId,
        userUid: user?.uid ?? null,
        authorName: String(body['authorName']),
        neighborhood: String(body['neighborhood']),
        residentYears: Number(body['residentYears']),
        body: String(body['body']),
      });

      if (!created) {
        sendJson(res, 404, { error: 'Question not found.' });
        return;
      }

      sendJson(res, 201, { answer: created });
      return;
    }

    sendJson(res, 404, { error: 'Not found.' });
  } catch (error) {
    if (error instanceof BodyTooLargeError) {
      sendJson(res, 413, { error: error.message });
      return;
    }
    if (error instanceof InvalidJsonError) {
      sendJson(res, 400, { error: error.message });
      return;
    }
    console.error('POST /api/questions error:', error);
    sendJson(res, 500, { error: 'Could not save your post.' });
  }
}
