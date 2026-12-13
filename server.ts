import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import { adminAuth } from './src/lib/firebase-admin.ts';
import { optionalAuth, requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  buildAdminCookieHeader,
  buildClearAdminCookieHeader,
  createAdminSessionToken,
  getAdminCookieName,
  hashPassword,
  parseCookieHeader,
  verifyAdminSessionToken,
  verifyHashedPassword,
  verifyPlaintextSecret,
} from './src/lib/adminAuth.ts';
import {
  approveInquiryToSponsor,
  claimAdminPassphraseHash,
  createAnswerRecord,
  createQuestionRecord,
  createSponsorInquiryRecord,
  createSponsorRecord,
  deleteAnswerById,
  deleteQuestionById,
  deleteSponsorById,
  getAdminOverviewData,
  getClaimedAdminHash,
  getFeedData,
  setInquiryStatus,
  setNeighborVerified,
  setQuestionPinned,
  setSponsorActive,
  syncFirebaseUser,
  toggleHelpfulVote,
} from './src/db/repository.ts';
import {
  validateAnswerInput,
  validateQuestionInput,
  validateSponsorInput,
  validateSponsorInquiryInput,
} from './src/lib/validation.ts';
import type { CategoryKey, SponsorInquiryItem } from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DEFAULT_OWNER_ADMIN_EMAIL = 'yssinsabry0@gmail.com';

function getAllowedAdminEmails(): Set<string> {
  const configured = process.env['ADMIN_EMAIL']?.trim();
  const list = configured
    ? configured
        .split(',')
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean)
    : [DEFAULT_OWNER_ADMIN_EMAIL];
  return new Set(list);
}

function getConfiguredAdminPassword(): string | null {
  const pw = process.env['ADMIN_PASSWORD']?.trim();
  return pw && pw.length > 0 ? pw : null;
}

function isSameOriginMutationSafe(req: Request): boolean {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    return true;
  }
  if (req.headers['x-requested-with'] === 'XMLHttpRequest') {
    return true;
  }
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host;
  if (origin && host) {
    try {
      return new URL(origin).host === host;
    } catch {
      return false;
    }
  }
  return false;
}

async function resolveAdminSession(req: Request): Promise<{
  authenticated: boolean;
  method: 'cookie' | 'firebase' | null;
  adminEmail?: string | null;
}> {
  const cookies = parseCookieHeader(req.headers.cookie);
  const cookieToken = cookies[getAdminCookieName()];
  if (cookieToken) {
    const verified = verifyAdminSessionToken(cookieToken);
    if (verified.valid) {
      return { authenticated: true, method: 'cookie', adminEmail: null };
    }
  }

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice('Bearer '.length).trim();
    if (bearer) {
      try {
        const decoded = await adminAuth.verifyIdToken(bearer);
        const email = decoded.email?.toLowerCase();
        if (email && getAllowedAdminEmails().has(email)) {
          return { authenticated: true, method: 'firebase', adminEmail: email };
        }
      } catch {
        // Fall through to unauthenticated
      }
    }
  }

  return { authenticated: false, method: null, adminEmail: null };
}

async function requireAdmin(req: Request, res: Response, next: NextFunction): Promise<void> {
  const session = await resolveAdminSession(req);
  if (!session.authenticated) {
    res.status(401).json({ error: 'Admin authentication required.' });
    return;
  }
  if (session.method === 'cookie' && !isSameOriginMutationSafe(req)) {
    res.status(403).json({ error: 'Cross-site request rejected.' });
    return;
  }
  next();
}

function parsePositiveId(raw: string): number | null {
  const num = Number(raw);
  if (!Number.isInteger(num) || num <= 0) return null;
  return num;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '256kb' }));

  // Public feed route
  app.get('/api/feed', async (req, res) => {
    try {
      const clientId =
        typeof req.headers['x-client-id'] === 'string'
          ? req.headers['x-client-id'].trim().slice(0, 100)
          : undefined;
      const data = await getFeedData(clientId);
      res.json(data);
    } catch (error) {
      console.error('GET /api/feed error:', error);
      res.status(500).json({ error: 'Could not load neighborhood feed.' });
    }
  });

  // Sync Firebase Auth user into PostgreSQL users & neighbors tables
  app.post('/api/auth/sync', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const displayName =
        typeof req.body?.displayName === 'string'
          ? req.body.displayName
          : (req.user!.name as string | undefined) ?? null;
      const clientId =
        typeof req.body?.clientId === 'string' ? req.body.clientId.slice(0, 100) : undefined;
      const neighborhood =
        typeof req.body?.neighborhood === 'string' ? req.body.neighborhood.slice(0, 80) : undefined;
      const residentYears =
        typeof req.body?.residentYears === 'number' ? req.body.residentYears : undefined;

      const synced = await syncFirebaseUser({
        uid,
        email,
        displayName,
        clientId,
        neighborhood,
        residentYears,
      });

      const isAdminEmail = email ? getAllowedAdminEmails().has(email.toLowerCase()) : false;
      res.json({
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
      console.error('POST /api/auth/sync error:', error);
      res.status(500).json({ error: 'Could not sync your neighbor profile.' });
    }
  });

  // Publish a new neighborhood question
  app.post('/api/questions', optionalAuth, async (req: AuthRequest, res) => {
    try {
      const validation = validateQuestionInput(req.body ?? {});
      if (!validation.valid) {
        res.status(400).json({ error: 'Please check the form fields.', errors: validation.errors });
        return;
      }

      const clientId =
        typeof req.body.clientId === 'string' && req.body.clientId.trim().length >= 8
          ? req.body.clientId.trim().slice(0, 100)
          : req.user?.uid
            ? `firebase_${req.user.uid}`
            : `anon_${Date.now().toString(36)}`;

      const created = await createQuestionRecord({
        clientId,
        userUid: req.user?.uid ?? null,
        authorName: req.body.authorName,
        neighborhood: req.body.neighborhood,
        residentYears: Number(req.body.residentYears),
        title: req.body.title,
        body: req.body.body,
        category: req.body.category as CategoryKey,
      });

      res.status(201).json({ question: created });
    } catch (error) {
      console.error('POST /api/questions error:', error);
      res.status(500).json({ error: 'Could not publish your question.' });
    }
  });

  // Post an answer to a question
  app.post('/api/questions/:id/answers', optionalAuth, async (req: AuthRequest, res) => {
    try {
      const questionId = parsePositiveId(req.params.id);
      if (!questionId) {
        res.status(400).json({ error: 'Invalid question ID.' });
        return;
      }

      const validation = validateAnswerInput(req.body ?? {});
      if (!validation.valid) {
        res.status(400).json({ error: 'Please check your answer details.', errors: validation.errors });
        return;
      }

      const clientId =
        typeof req.body.clientId === 'string' && req.body.clientId.trim().length >= 8
          ? req.body.clientId.trim().slice(0, 100)
          : req.user?.uid
            ? `firebase_${req.user.uid}`
            : `anon_${Date.now().toString(36)}`;

      const created = await createAnswerRecord({
        questionId,
        clientId,
        userUid: req.user?.uid ?? null,
        authorName: req.body.authorName,
        neighborhood: req.body.neighborhood,
        residentYears: Number(req.body.residentYears),
        body: req.body.body,
      });

      if (!created) {
        res.status(404).json({ error: 'Question not found.' });
        return;
      }

      res.status(201).json({ answer: created });
    } catch (error) {
      console.error('POST /api/questions/:id/answers error:', error);
      res.status(500).json({ error: 'Could not save your answer.' });
    }
  });

  // Toggle helpful vote on an answer (rate-limited per clientId in PostgreSQL)
  app.post('/api/answers/:id/helpful', async (req, res) => {
    try {
      const answerId = parsePositiveId(req.params.id);
      if (!answerId) {
        res.status(400).json({ error: 'Invalid answer ID.' });
        return;
      }

      const clientId =
        typeof req.body?.clientId === 'string' && req.body.clientId.trim().length >= 8
          ? req.body.clientId.trim().slice(0, 100)
          : typeof req.headers['x-client-id'] === 'string' &&
              req.headers['x-client-id'].trim().length >= 8
            ? req.headers['x-client-id'].trim().slice(0, 100)
            : null;

      if (!clientId) {
        res.status(400).json({ error: 'Missing client identifier.' });
        return;
      }

      const result = await toggleHelpfulVote({ answerId, clientId });
      if (!result) {
        res.status(404).json({ error: 'Answer not found.' });
        return;
      }

      res.json(result);
    } catch (error) {
      console.error('POST /api/answers/:id/helpful error:', error);
      res.status(500).json({ error: 'Could not record helpful vote.' });
    }
  });

  // Submit local business sponsorship inquiry
  app.post('/api/sponsor-inquiries', async (req, res) => {
    try {
      const validation = validateSponsorInquiryInput(req.body ?? {});
      if (!validation.valid) {
        res.status(400).json({ error: 'Please check the sponsorship form.', errors: validation.errors });
        return;
      }

      const created = await createSponsorInquiryRecord({
        businessName: req.body.businessName,
        contactName: req.body.contactName,
        email: req.body.email,
        phone: typeof req.body.phone === 'string' ? req.body.phone : undefined,
        category: req.body.category as CategoryKey,
        neighborhood: req.body.neighborhood,
        websiteUrl: typeof req.body.websiteUrl === 'string' ? req.body.websiteUrl : undefined,
        message: req.body.message,
      });

      res.status(201).json({ inquiry: created });
    } catch (error) {
      console.error('POST /api/sponsor-inquiries error:', error);
      res.status(500).json({ error: 'Could not submit your sponsorship request.' });
    }
  });

  // Admin auth status
  app.get('/api/admin/status', async (req, res) => {
    try {
      const session = await resolveAdminSession(req);
      const envPassword = getConfiguredAdminPassword();
      const claimedHash = envPassword ? null : await getClaimedAdminHash();

      res.json({
        authenticated: session.authenticated,
        method: session.method,
        adminEmail: session.adminEmail ?? null,
        usingEnvPassword: Boolean(envPassword),
        needsSetup: !envPassword && !claimedHash,
      });
    } catch (error) {
      console.error('GET /api/admin/status error:', error);
      res.status(500).json({ error: 'Could not verify admin session.' });
    }
  });

  // One-time first-run admin passphrase claim when ADMIN_PASSWORD env var is unset
  app.post('/api/admin/setup', async (req, res) => {
    try {
      if (!isSameOriginMutationSafe(req)) {
        res.status(403).json({ error: 'Cross-site request rejected.' });
        return;
      }

      if (getConfiguredAdminPassword()) {
        res.status(409).json({ error: 'Admin passphrase is already configured via environment.' });
        return;
      }

      const passphrase = typeof req.body?.passphrase === 'string' ? req.body.passphrase.trim() : '';
      if (passphrase.length < 8 || passphrase.length > 128) {
        res.status(400).json({ error: 'Passphrase must be at least 8 characters long.' });
        return;
      }

      const hash = hashPassword(passphrase);
      const claimed = await claimAdminPassphraseHash(hash);
      if (!claimed) {
        res.status(409).json({ error: 'Admin passphrase has already been claimed. Please sign in.' });
        return;
      }

      const token = createAdminSessionToken('solo-admin');
      res.setHeader('Set-Cookie', buildAdminCookieHeader(token));
      res.status(201).json({ authenticated: true, method: 'cookie' });
    } catch (error) {
      console.error('POST /api/admin/setup error:', error);
      res.status(500).json({ error: 'Could not configure admin passphrase.' });
    }
  });

  // Admin passphrase sign-in
  app.post('/api/admin/login', async (req, res) => {
    try {
      if (!isSameOriginMutationSafe(req)) {
        res.status(403).json({ error: 'Cross-site request rejected.' });
        return;
      }

      const passphrase = typeof req.body?.passphrase === 'string' ? req.body.passphrase : '';
      if (!passphrase) {
        res.status(400).json({ error: 'Please enter the admin passphrase.' });
        return;
      }

      const envPassword = getConfiguredAdminPassword();
      let isValid = false;

      if (envPassword) {
        isValid = verifyPlaintextSecret(passphrase, envPassword);
      } else {
        const storedHash = await getClaimedAdminHash();
        if (!storedHash) {
          res.status(400).json({ error: 'Admin passphrase has not been claimed yet.' });
          return;
        }
        isValid = verifyHashedPassword(passphrase, storedHash);
      }

      if (!isValid) {
        res.status(401).json({ error: 'Incorrect admin passphrase.' });
        return;
      }

      const token = createAdminSessionToken('solo-admin');
      res.setHeader('Set-Cookie', buildAdminCookieHeader(token));
      res.json({ authenticated: true, method: 'cookie' });
    } catch (error) {
      console.error('POST /api/admin/login error:', error);
      res.status(500).json({ error: 'Could not complete admin sign-in.' });
    }
  });

  // Admin sign-out
  app.post('/api/admin/logout', (req, res) => {
    if (!isSameOriginMutationSafe(req)) {
      res.status(403).json({ error: 'Cross-site request rejected.' });
      return;
    }
    res.setHeader('Set-Cookie', buildClearAdminCookieHeader());
    res.json({ ok: true });
  });

  // Protected Admin Moderation API
  app.get('/api/admin/overview', requireAdmin, async (_req, res) => {
    try {
      const overview = await getAdminOverviewData();
      res.json(overview);
    } catch (error) {
      console.error('GET /api/admin/overview error:', error);
      res.status(500).json({ error: 'Could not load admin dashboard.' });
    }
  });

  app.patch('/api/admin/questions/:id/pin', requireAdmin, async (req, res) => {
    try {
      const id = parsePositiveId(req.params.id);
      if (!id || typeof req.body?.isPinned !== 'boolean') {
        res.status(400).json({ error: 'Invalid pin update payload.' });
        return;
      }
      const updated = await setQuestionPinned(id, req.body.isPinned);
      if (!updated) {
        res.status(404).json({ error: 'Question not found.' });
        return;
      }
      res.json(updated);
    } catch (error) {
      console.error('PATCH /api/admin/questions/:id/pin error:', error);
      res.status(500).json({ error: 'Could not update pin state.' });
    }
  });

  app.delete('/api/admin/questions/:id', requireAdmin, async (req, res) => {
    try {
      const id = parsePositiveId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid question ID.' });
        return;
      }
      const deleted = await deleteQuestionById(id);
      if (!deleted) {
        res.status(404).json({ error: 'Question not found.' });
        return;
      }
      res.json({ deleted: true, id });
    } catch (error) {
      console.error('DELETE /api/admin/questions/:id error:', error);
      res.status(500).json({ error: 'Could not delete question.' });
    }
  });

  app.delete('/api/admin/answers/:id', requireAdmin, async (req, res) => {
    try {
      const id = parsePositiveId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid answer ID.' });
        return;
      }
      const deleted = await deleteAnswerById(id);
      if (!deleted) {
        res.status(404).json({ error: 'Answer not found.' });
        return;
      }
      res.json({ deleted: true, id });
    } catch (error) {
      console.error('DELETE /api/admin/answers/:id error:', error);
      res.status(500).json({ error: 'Could not delete answer.' });
    }
  });

  app.patch('/api/admin/neighbors/:id/verify', requireAdmin, async (req, res) => {
    try {
      const id = parsePositiveId(req.params.id);
      if (!id || typeof req.body?.isVerified !== 'boolean') {
        res.status(400).json({ error: 'Invalid verification update payload.' });
        return;
      }
      const updated = await setNeighborVerified(id, req.body.isVerified);
      if (!updated) {
        res.status(404).json({ error: 'Neighbor not found.' });
        return;
      }
      res.json(updated);
    } catch (error) {
      console.error('PATCH /api/admin/neighbors/:id/verify error:', error);
      res.status(500).json({ error: 'Could not update neighbor verification.' });
    }
  });

  app.post('/api/admin/sponsors', requireAdmin, async (req, res) => {
    try {
      const validation = validateSponsorInput(req.body ?? {});
      if (!validation.valid) {
        res.status(400).json({ error: 'Please check sponsor details.', errors: validation.errors });
        return;
      }
      const sponsor = await createSponsorRecord({
        businessName: req.body.businessName,
        category: req.body.category as CategoryKey,
        tagline: req.body.tagline,
        description: req.body.description,
        offerText: typeof req.body.offerText === 'string' ? req.body.offerText : undefined,
        websiteUrl: typeof req.body.websiteUrl === 'string' ? req.body.websiteUrl : undefined,
        phone: typeof req.body.phone === 'string' ? req.body.phone : undefined,
        neighborhood: req.body.neighborhood,
        isActive: true,
      });
      res.status(201).json({ sponsor });
    } catch (error) {
      console.error('POST /api/admin/sponsors error:', error);
      res.status(500).json({ error: 'Could not publish sponsor.' });
    }
  });

  app.patch('/api/admin/sponsors/:id/active', requireAdmin, async (req, res) => {
    try {
      const id = parsePositiveId(req.params.id);
      if (!id || typeof req.body?.isActive !== 'boolean') {
        res.status(400).json({ error: 'Invalid sponsor status payload.' });
        return;
      }
      const updated = await setSponsorActive(id, req.body.isActive);
      if (!updated) {
        res.status(404).json({ error: 'Sponsor not found.' });
        return;
      }
      res.json(updated);
    } catch (error) {
      console.error('PATCH /api/admin/sponsors/:id/active error:', error);
      res.status(500).json({ error: 'Could not update sponsor state.' });
    }
  });

  app.delete('/api/admin/sponsors/:id', requireAdmin, async (req, res) => {
    try {
      const id = parsePositiveId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid sponsor ID.' });
        return;
      }
      const deleted = await deleteSponsorById(id);
      if (!deleted) {
        res.status(404).json({ error: 'Sponsor not found.' });
        return;
      }
      res.json({ deleted: true, id });
    } catch (error) {
      console.error('DELETE /api/admin/sponsors/:id error:', error);
      res.status(500).json({ error: 'Could not delete sponsor.' });
    }
  });

  app.patch('/api/admin/inquiries/:id/status', requireAdmin, async (req, res) => {
    try {
      const id = parsePositiveId(req.params.id);
      const allowedStatuses: SponsorInquiryItem['status'][] = [
        'pending',
        'contacted',
        'approved',
        'archived',
      ];
      if (!id || !allowedStatuses.includes(req.body?.status)) {
        res.status(400).json({ error: 'Invalid inquiry status.' });
        return;
      }
      const updated = await setInquiryStatus(id, req.body.status);
      if (!updated) {
        res.status(404).json({ error: 'Inquiry not found.' });
        return;
      }
      res.json(updated);
    } catch (error) {
      console.error('PATCH /api/admin/inquiries/:id/status error:', error);
      res.status(500).json({ error: 'Could not update inquiry status.' });
    }
  });

  app.post('/api/admin/inquiries/:id/approve', requireAdmin, async (req, res) => {
    try {
      const id = parsePositiveId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid inquiry ID.' });
        return;
      }
      const sponsor = await approveInquiryToSponsor(id);
      if (!sponsor) {
        res.status(404).json({ error: 'Inquiry not found.' });
        return;
      }
      res.status(201).json({ sponsor });
    } catch (error) {
      console.error('POST /api/admin/inquiries/:id/approve error:', error);
      res.status(500).json({ error: 'Could not approve inquiry.' });
    }
  });

  // Frontend Vite middleware in dev or static build in prod
  const isProd = process.env['NODE_ENV'] === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env['PORT']) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`NeighborKnow server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
