import { createSponsorInquiryRecord } from '../src/db/repository.ts';
import { validateSponsorInquiryInput } from '../src/lib/validation.ts';
import type { CategoryKey } from '../src/types.ts';
import {
  BodyTooLargeError,
  InvalidJsonError,
  methodNotAllowed,
  readJsonBody,
  sendJson,
  type ApiRequest,
  type ApiResponse,
} from './_lib/http.ts';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if ((req.method || 'GET').toUpperCase() !== 'POST') {
    methodNotAllowed(res, ['POST']);
    return;
  }

  try {
    const body = await readJsonBody(req);
    const validation = validateSponsorInquiryInput({
      businessName: typeof body['businessName'] === 'string' ? body['businessName'] : undefined,
      contactName: typeof body['contactName'] === 'string' ? body['contactName'] : undefined,
      email: typeof body['email'] === 'string' ? body['email'] : undefined,
      category: typeof body['category'] === 'string' ? body['category'] : undefined,
      neighborhood: typeof body['neighborhood'] === 'string' ? body['neighborhood'] : undefined,
      websiteUrl: typeof body['websiteUrl'] === 'string' ? body['websiteUrl'] : undefined,
      message: typeof body['message'] === 'string' ? body['message'] : undefined,
    });

    if (!validation.valid) {
      sendJson(res, 400, {
        error: 'Please check the sponsorship form.',
        errors: validation.errors,
      });
      return;
    }

    const created = await createSponsorInquiryRecord({
      businessName: String(body['businessName']),
      contactName: String(body['contactName']),
      email: String(body['email']),
      phone: typeof body['phone'] === 'string' ? body['phone'] : undefined,
      category: body['category'] as CategoryKey,
      neighborhood: String(body['neighborhood']),
      websiteUrl: typeof body['websiteUrl'] === 'string' ? body['websiteUrl'] : undefined,
      message: String(body['message']),
    });

    sendJson(res, 201, { inquiry: created });
  } catch (error) {
    if (error instanceof BodyTooLargeError) {
      sendJson(res, 413, { error: error.message });
      return;
    }
    if (error instanceof InvalidJsonError) {
      sendJson(res, 400, { error: error.message });
      return;
    }
    console.error('POST /api/sponsor-inquiries error:', error);
    sendJson(res, 500, { error: 'Could not submit your sponsorship request.' });
  }
}
