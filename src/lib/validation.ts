import { CATEGORY_KEYS, type CategoryKey, type QuestionItem } from '../types.ts';

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

export function isValidCategory(value: string): value is CategoryKey {
  return (CATEGORY_KEYS as string[]).includes(value);
}

export function sanitizeSafeUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function isExplicitlyUnsafeUrl(raw: string | null | undefined): boolean {
  if (!raw || !raw.trim()) return false;
  const trimmed = raw.trim().toLowerCase();
  if (
    trimmed.startsWith('javascript:') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('vbscript:') ||
    trimmed.startsWith('file:')
  ) {
    return true;
  }
  return sanitizeSafeUrl(raw) === null;
}

export function validateQuestionInput(input: {
  title?: string;
  body?: string;
  category?: string;
  authorName?: string;
  neighborhood?: string;
  residentYears?: number;
}): ValidationResult {
  const errors: Record<string, string> = {};
  const title = (input.title ?? '').trim();
  const body = (input.body ?? '').trim();
  const authorName = (input.authorName ?? '').trim();
  const neighborhood = (input.neighborhood ?? '').trim();
  const years = Number(input.residentYears);

  if (title.length < 8) {
    errors.title = 'Please enter a clear question title (at least 8 characters).';
  } else if (title.length > 180) {
    errors.title = 'Title must be 180 characters or fewer.';
  }

  if (body.length < 12) {
    errors.body = 'Please share a bit more context (at least 12 characters).';
  } else if (body.length > 2000) {
    errors.body = 'Details must be 2000 characters or fewer.';
  }

  if (!input.category || !isValidCategory(input.category)) {
    errors.category = 'Please choose a valid category.';
  }

  if (authorName.length < 2 || authorName.length > 60) {
    errors.authorName = 'Please enter your name (2–60 characters).';
  }

  if (neighborhood.length < 2 || neighborhood.length > 80) {
    errors.neighborhood = 'Please enter your neighborhood.';
  }

  if (!Number.isFinite(years) || years < 0 || years > 95) {
    errors.residentYears = 'Years in neighborhood must be between 0 and 95.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateAnswerInput(input: {
  body?: string;
  authorName?: string;
  neighborhood?: string;
  residentYears?: number;
}): ValidationResult {
  const errors: Record<string, string> = {};
  const body = (input.body ?? '').trim();
  const authorName = (input.authorName ?? '').trim();
  const neighborhood = (input.neighborhood ?? '').trim();
  const years = Number(input.residentYears);

  if (body.length < 8) {
    errors.body = 'Please write a helpful answer (at least 8 characters).';
  } else if (body.length > 2000) {
    errors.body = 'Answer must be 2000 characters or fewer.';
  }

  if (authorName.length < 2 || authorName.length > 60) {
    errors.authorName = 'Please enter your name (2–60 characters).';
  }

  if (neighborhood.length < 2 || neighborhood.length > 80) {
    errors.neighborhood = 'Please enter your neighborhood.';
  }

  if (!Number.isFinite(years) || years < 0 || years > 95) {
    errors.residentYears = 'Years in neighborhood must be between 0 and 95.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateSponsorInquiryInput(input: {
  businessName?: string;
  contactName?: string;
  email?: string;
  category?: string;
  neighborhood?: string;
  websiteUrl?: string;
  message?: string;
}): ValidationResult {
  const errors: Record<string, string> = {};
  const businessName = (input.businessName ?? '').trim();
  const contactName = (input.contactName ?? '').trim();
  const email = (input.email ?? '').trim();
  const neighborhood = (input.neighborhood ?? '').trim();
  const message = (input.message ?? '').trim();

  if (businessName.length < 2 || businessName.length > 100) {
    errors.businessName = 'Please enter your business name.';
  }

  if (contactName.length < 2 || contactName.length > 80) {
    errors.contactName = 'Please enter a contact name.';
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'Please enter a valid email address.';
  }

  if (!input.category || !isValidCategory(input.category)) {
    errors.category = 'Please choose a business category.';
  }

  if (neighborhood.length < 2 || neighborhood.length > 80) {
    errors.neighborhood = 'Please specify the neighborhood you serve.';
  }

  if (input.websiteUrl && input.websiteUrl.trim() && isExplicitlyUnsafeUrl(input.websiteUrl)) {
    errors.websiteUrl = 'Please enter a valid http:// or https:// website URL.';
  }

  if (message.length < 15 || message.length > 1500) {
    errors.message = 'Tell neighbors what makes your business stand out (at least 15 characters).';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateSponsorInput(input: {
  businessName?: string;
  category?: string;
  tagline?: string;
  description?: string;
  neighborhood?: string;
  websiteUrl?: string;
}): ValidationResult {
  const errors: Record<string, string> = {};
  if ((input.businessName ?? '').trim().length < 2) {
    errors.businessName = 'Business name is required.';
  }
  if (!input.category || !isValidCategory(input.category)) {
    errors.category = 'Valid category is required.';
  }
  if ((input.tagline ?? '').trim().length < 5) {
    errors.tagline = 'Tagline must be at least 5 characters.';
  }
  if ((input.description ?? '').trim().length < 10) {
    errors.description = 'Description must be at least 10 characters.';
  }
  if ((input.neighborhood ?? '').trim().length < 2) {
    errors.neighborhood = 'Neighborhood is required.';
  }
  if (input.websiteUrl && input.websiteUrl.trim() && isExplicitlyUnsafeUrl(input.websiteUrl)) {
    errors.websiteUrl = 'Website must be a valid http(s) URL.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function filterAndSortQuestions(
  items: QuestionItem[],
  options: {
    category?: string;
    neighborhood?: string;
    query?: string;
    sort?: 'recent' | 'helpful' | 'unanswered';
  },
): QuestionItem[] {
  const query = (options.query ?? '').trim().toLowerCase();
  const category = options.category && options.category !== 'all' ? options.category : null;
  const neighborhood =
    options.neighborhood && options.neighborhood !== 'all' ? options.neighborhood : null;
  const sort = options.sort ?? 'recent';

  const filtered = items.filter((item) => {
    if (category && item.category !== category) {
      return false;
    }
    if (neighborhood && item.neighborhood !== neighborhood) {
      return false;
    }
    if (sort === 'unanswered' && item.answers.length > 0) {
      return false;
    }
    if (!query) return true;

    const haystack = [
      item.title,
      item.body,
      item.neighborhood,
      item.author.name,
      ...item.answers.map((a) => `${a.body} ${a.author.name}`),
    ]
      .join(' ')
      .toLowerCase();

    return haystack.includes(query);
  });

  return [...filtered].sort((a, b) => {
    if (a.isPinned !== b.isPinned) {
      return a.isPinned ? -1 : 1;
    }
    if (sort === 'helpful') {
      const aScore = a.answers.reduce((sum, ans) => sum + ans.helpfulCount, 0);
      const bScore = b.answers.reduce((sum, ans) => sum + ans.helpfulCount, 0);
      if (aScore !== bScore) return bScore - aScore;
    }
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}
