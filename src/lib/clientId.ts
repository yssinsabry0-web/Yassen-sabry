import { DEFAULT_NEIGHBORHOOD_NAME } from '../types.ts';

const CLIENT_ID_KEY = 'neighborknow_client_id';
const PROFILE_KEY = 'neighborknow_profile';

export interface LocalNeighborProfile {
  name: string;
  neighborhood: string;
  residentYears: number;
}

export function getOrCreateClientId(): string {
  if (typeof window === 'undefined') return 'server-anonymous';
  try {
    const existing = window.localStorage.getItem(CLIENT_ID_KEY);
    if (existing && existing.length >= 8) {
      return existing;
    }
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? `nk_${crypto.randomUUID()}`
        : `nk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(CLIENT_ID_KEY, generated);
    return generated;
  } catch {
    return `nk_session_${Date.now().toString(36)}`;
  }
}

export function getSavedNeighborProfile(): LocalNeighborProfile {
  if (typeof window === 'undefined') {
    return { name: '', neighborhood: DEFAULT_NEIGHBORHOOD_NAME, residentYears: 3 };
  }
  try {
    const raw = window.localStorage.getItem(PROFILE_KEY);
    if (!raw) return { name: '', neighborhood: DEFAULT_NEIGHBORHOOD_NAME, residentYears: 3 };
    const parsed = JSON.parse(raw) as Partial<LocalNeighborProfile>;
    return {
      name: typeof parsed.name === 'string' ? parsed.name : '',
      neighborhood:
        typeof parsed.neighborhood === 'string' && parsed.neighborhood
          ? parsed.neighborhood
          : DEFAULT_NEIGHBORHOOD_NAME,
      residentYears:
        typeof parsed.residentYears === 'number' && Number.isFinite(parsed.residentYears)
          ? parsed.residentYears
          : 3,
    };
  } catch {
    return { name: '', neighborhood: DEFAULT_NEIGHBORHOOD_NAME, residentYears: 3 };
  }
}

export function saveNeighborProfile(profile: LocalNeighborProfile): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors
  }
}
