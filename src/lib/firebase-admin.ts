import { readFileSync } from 'node:fs';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

function resolveFirebaseProjectId(): string | undefined {
  const fromEnv =
    process.env['FIREBASE_PROJECT_ID']?.trim() ||
    process.env['VITE_FIREBASE_PROJECT_ID']?.trim();
  if (fromEnv) return fromEnv;

  try {
    const raw = readFileSync(new URL('../../firebase-applet-config.json', import.meta.url), 'utf8');
    const parsed = JSON.parse(raw) as { projectId?: string };
    return parsed.projectId?.trim() || undefined;
  } catch {
    return undefined;
  }
}

const projectId = resolveFirebaseProjectId();

const adminApp = getApps().length
  ? getApp()
  : initializeApp(projectId ? { projectId } : undefined);

export const adminAuth = getAuth(adminApp);
