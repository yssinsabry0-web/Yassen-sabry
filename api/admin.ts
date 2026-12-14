import {
  approveInquiryToSponsor,
  claimAdminPassphraseHash,
  createSponsorRecord,
  deleteAnswerById,
  deleteQuestionById,
  deleteSponsorById,
  getAdminOverviewData,
  getClaimedAdminHash,
  setInquiryStatus,
  setNeighborVerified,
  setQuestionPinned,
  setSponsorActive,
} from '../src/db/repository.ts';
import {
  buildAdminCookieHeader,
  buildClearAdminCookieHeader,
  createAdminSessionToken,
  hashPassword,
  verifyHashedPassword,
  verifyPlaintextSecret,
} from '../src/lib/adminAuth.ts';
import { validateSponsorInput } from '../src/lib/validation.ts';
import type { CategoryKey, SponsorInquiryItem } from '../src/types.ts';
import {
  getConfiguredAdminPassword,
  requireAdminSession,
  resolveAdminSession,
} from './_lib/auth.ts';
import {
  BodyTooLargeError,
  getSubPath,
  InvalidJsonError,
  isSameOriginMutationSafe,
  methodNotAllowed,
  parsePositiveId,
  readJsonBody,
  sendJson,
  type ApiRequest,
  type ApiResponse,
} from './_lib/http.ts';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  const method = (req.method || 'GET').toUpperCase();
  const subPath = getSubPath(req, '/api/admin');
  const segments = subPath ? subPath.split('/') : [];

  try {
    // GET /api/admin/status
    if (subPath === 'status') {
      if (method !== 'GET') {
        methodNotAllowed(res, ['GET']);
        return;
      }
      const session = await resolveAdminSession(req);
      const envPassword = getConfiguredAdminPassword();
      const claimedHash = envPassword ? null : await getClaimedAdminHash();
      sendJson(res, 200, {
        authenticated: session.authenticated,
        method: session.method,
        adminEmail: session.adminEmail ?? null,
        usingEnvPassword: Boolean(envPassword),
        needsSetup: !envPassword && !claimedHash,
      });
      return;
    }

    // POST /api/admin/setup
    if (subPath === 'setup') {
      if (method !== 'POST') {
        methodNotAllowed(res, ['POST']);
        return;
      }
      if (!isSameOriginMutationSafe(req)) {
        sendJson(res, 403, { error: 'Cross-site request rejected.' });
        return;
      }
      if (getConfiguredAdminPassword()) {
        sendJson(res, 409, { error: 'Admin passphrase is already configured via environment.' });
        return;
      }

      const body = await readJsonBody(req);
      const passphrase = typeof body['passphrase'] === 'string' ? body['passphrase'].trim() : '';
      if (passphrase.length < 8 || passphrase.length > 128) {
        sendJson(res, 400, { error: 'Passphrase must be at least 8 characters long.' });
        return;
      }

      const hash = hashPassword(passphrase);
      const claimed = await claimAdminPassphraseHash(hash);
      if (!claimed) {
        sendJson(res, 409, {
          error: 'Admin passphrase has already been claimed. Please sign in.',
        });
        return;
      }

      const token = createAdminSessionToken('solo-admin');
      sendJson(
        res,
        201,
        { authenticated: true, method: 'cookie' },
        { 'Set-Cookie': buildAdminCookieHeader(token) },
      );
      return;
    }

    // POST /api/admin/login
    if (subPath === 'login') {
      if (method !== 'POST') {
        methodNotAllowed(res, ['POST']);
        return;
      }
      if (!isSameOriginMutationSafe(req)) {
        sendJson(res, 403, { error: 'Cross-site request rejected.' });
        return;
      }

      const body = await readJsonBody(req);
      const passphrase = typeof body['passphrase'] === 'string' ? body['passphrase'] : '';
      if (!passphrase) {
        sendJson(res, 400, { error: 'Please enter the admin passphrase.' });
        return;
      }

      const envPassword = getConfiguredAdminPassword();
      let isValid = false;

      if (envPassword) {
        isValid = verifyPlaintextSecret(passphrase, envPassword);
      } else {
        const storedHash = await getClaimedAdminHash();
        if (!storedHash) {
          sendJson(res, 400, { error: 'Admin passphrase has not been claimed yet.' });
          return;
        }
        isValid = verifyHashedPassword(passphrase, storedHash);
      }

      if (!isValid) {
        sendJson(res, 401, { error: 'Incorrect admin passphrase.' });
        return;
      }

      const token = createAdminSessionToken('solo-admin');
      sendJson(
        res,
        200,
        { authenticated: true, method: 'cookie' },
        { 'Set-Cookie': buildAdminCookieHeader(token) },
      );
      return;
    }

    // POST /api/admin/logout
    if (subPath === 'logout') {
      if (method !== 'POST') {
        methodNotAllowed(res, ['POST']);
        return;
      }
      if (!isSameOriginMutationSafe(req)) {
        sendJson(res, 403, { error: 'Cross-site request rejected.' });
        return;
      }
      sendJson(res, 200, { ok: true }, { 'Set-Cookie': buildClearAdminCookieHeader() });
      return;
    }

    // All routes below require authenticated admin session
    const authorized = await requireAdminSession(req, res);
    if (!authorized) return;

    // GET /api/admin/overview
    if (subPath === 'overview') {
      if (method !== 'GET') {
        methodNotAllowed(res, ['GET']);
        return;
      }
      const overview = await getAdminOverviewData();
      sendJson(res, 200, overview);
      return;
    }

    // /api/admin/questions/:id/pin and /api/admin/questions/:id
    if (segments[0] === 'questions') {
      const id = parsePositiveId(segments[1]);
      if (!id) {
        sendJson(res, 400, { error: 'Invalid question ID.' });
        return;
      }

      if (segments.length === 3 && segments[2] === 'pin') {
        if (method !== 'PATCH') {
          methodNotAllowed(res, ['PATCH']);
          return;
        }
        const body = await readJsonBody(req);
        if (typeof body['isPinned'] !== 'boolean') {
          sendJson(res, 400, { error: 'Invalid pin update payload.' });
          return;
        }
        const updated = await setQuestionPinned(id, body['isPinned']);
        if (!updated) {
          sendJson(res, 404, { error: 'Question not found.' });
          return;
        }
        sendJson(res, 200, updated);
        return;
      }

      if (segments.length === 2) {
        if (method !== 'DELETE') {
          methodNotAllowed(res, ['DELETE']);
          return;
        }
        const deleted = await deleteQuestionById(id);
        if (!deleted) {
          sendJson(res, 404, { error: 'Question not found.' });
          return;
        }
        sendJson(res, 200, { deleted: true, id });
        return;
      }
    }

    // DELETE /api/admin/answers/:id
    if (segments[0] === 'answers' && segments.length === 2) {
      if (method !== 'DELETE') {
        methodNotAllowed(res, ['DELETE']);
        return;
      }
      const id = parsePositiveId(segments[1]);
      if (!id) {
        sendJson(res, 400, { error: 'Invalid answer ID.' });
        return;
      }
      const deleted = await deleteAnswerById(id);
      if (!deleted) {
        sendJson(res, 404, { error: 'Answer not found.' });
        return;
      }
      sendJson(res, 200, { deleted: true, id });
      return;
    }

    // PATCH /api/admin/neighbors/:id/verify
    if (segments[0] === 'neighbors' && segments.length === 3 && segments[2] === 'verify') {
      if (method !== 'PATCH') {
        methodNotAllowed(res, ['PATCH']);
        return;
      }
      const id = parsePositiveId(segments[1]);
      const body = await readJsonBody(req);
      if (!id || typeof body['isVerified'] !== 'boolean') {
        sendJson(res, 400, { error: 'Invalid verification update payload.' });
        return;
      }
      const updated = await setNeighborVerified(id, body['isVerified']);
      if (!updated) {
        sendJson(res, 404, { error: 'Neighbor not found.' });
        return;
      }
      sendJson(res, 200, updated);
      return;
    }

    // /api/admin/sponsors, /api/admin/sponsors/:id/active, /api/admin/sponsors/:id
    if (segments[0] === 'sponsors') {
      if (segments.length === 1) {
        if (method !== 'POST') {
          methodNotAllowed(res, ['POST']);
          return;
        }
        const body = await readJsonBody(req);
        const validation = validateSponsorInput({
          businessName: typeof body['businessName'] === 'string' ? body['businessName'] : undefined,
          category: typeof body['category'] === 'string' ? body['category'] : undefined,
          tagline: typeof body['tagline'] === 'string' ? body['tagline'] : undefined,
          description: typeof body['description'] === 'string' ? body['description'] : undefined,
          neighborhood: typeof body['neighborhood'] === 'string' ? body['neighborhood'] : undefined,
          websiteUrl: typeof body['websiteUrl'] === 'string' ? body['websiteUrl'] : undefined,
        });
        if (!validation.valid) {
          sendJson(res, 400, {
            error: 'Please check sponsor details.',
            errors: validation.errors,
          });
          return;
        }
        const sponsor = await createSponsorRecord({
          businessName: String(body['businessName']),
          category: body['category'] as CategoryKey,
          tagline: String(body['tagline']),
          description: String(body['description']),
          offerText: typeof body['offerText'] === 'string' ? body['offerText'] : undefined,
          websiteUrl: typeof body['websiteUrl'] === 'string' ? body['websiteUrl'] : undefined,
          phone: typeof body['phone'] === 'string' ? body['phone'] : undefined,
          neighborhood: String(body['neighborhood']),
          isActive: true,
        });
        sendJson(res, 201, { sponsor });
        return;
      }

      const id = parsePositiveId(segments[1]);
      if (!id) {
        sendJson(res, 400, { error: 'Invalid sponsor ID.' });
        return;
      }

      if (segments.length === 3 && segments[2] === 'active') {
        if (method !== 'PATCH') {
          methodNotAllowed(res, ['PATCH']);
          return;
        }
        const body = await readJsonBody(req);
        if (typeof body['isActive'] !== 'boolean') {
          sendJson(res, 400, { error: 'Invalid sponsor status payload.' });
          return;
        }
        const updated = await setSponsorActive(id, body['isActive']);
        if (!updated) {
          sendJson(res, 404, { error: 'Sponsor not found.' });
          return;
        }
        sendJson(res, 200, updated);
        return;
      }

      if (segments.length === 2) {
        if (method !== 'DELETE') {
          methodNotAllowed(res, ['DELETE']);
          return;
        }
        const deleted = await deleteSponsorById(id);
        if (!deleted) {
          sendJson(res, 404, { error: 'Sponsor not found.' });
          return;
        }
        sendJson(res, 200, { deleted: true, id });
        return;
      }
    }

    // /api/admin/inquiries/:id/status and /api/admin/inquiries/:id/approve
    if (segments[0] === 'inquiries' && segments.length === 3) {
      const id = parsePositiveId(segments[1]);
      if (!id) {
        sendJson(res, 400, { error: 'Invalid inquiry ID.' });
        return;
      }

      if (segments[2] === 'status') {
        if (method !== 'PATCH') {
          methodNotAllowed(res, ['PATCH']);
          return;
        }
        const body = await readJsonBody(req);
        const allowedStatuses: SponsorInquiryItem['status'][] = [
          'pending',
          'contacted',
          'approved',
          'archived',
        ];
        const nextStatus = body['status'] as SponsorInquiryItem['status'];
        if (!allowedStatuses.includes(nextStatus)) {
          sendJson(res, 400, { error: 'Invalid inquiry status.' });
          return;
        }
        const updated = await setInquiryStatus(id, nextStatus);
        if (!updated) {
          sendJson(res, 404, { error: 'Inquiry not found.' });
          return;
        }
        sendJson(res, 200, updated);
        return;
      }

      if (segments[2] === 'approve') {
        if (method !== 'POST') {
          methodNotAllowed(res, ['POST']);
          return;
        }
        const sponsor = await approveInquiryToSponsor(id);
        if (!sponsor) {
          sendJson(res, 404, { error: 'Inquiry not found.' });
          return;
        }
        sendJson(res, 201, { sponsor });
        return;
      }
    }

    sendJson(res, 404, { error: 'Admin endpoint not found.' });
  } catch (error) {
    if (error instanceof BodyTooLargeError) {
      sendJson(res, 413, { error: error.message });
      return;
    }
    if (error instanceof InvalidJsonError) {
      sendJson(res, 400, { error: error.message });
      return;
    }
    console.error(`Admin API error (${method} /api/admin/${subPath}):`, error);
    sendJson(res, 500, { error: 'Admin request failed.' });
  }
}
