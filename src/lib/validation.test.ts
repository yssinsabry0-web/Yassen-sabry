import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filterAndSortQuestions,
  isExplicitlyUnsafeUrl,
  sanitizeSafeUrl,
  validateAnswerInput,
  validateQuestionInput,
  validateSponsorInquiryInput,
} from './validation.ts';
import type { QuestionItem } from '../types.ts';

test('sanitizeSafeUrl allows http/https and rejects javascript/data URLs', () => {
  assert.equal(sanitizeSafeUrl('https://cedarplumbing.local/book'), 'https://cedarplumbing.local/book');
  assert.equal(sanitizeSafeUrl('cedarplumbing.local'), 'https://cedarplumbing.local/');
  assert.equal(sanitizeSafeUrl('javascript:alert(1)'), null);
  assert.equal(isExplicitlyUnsafeUrl('javascript:alert(1)'), true);
  assert.equal(isExplicitlyUnsafeUrl('data:text/html,<h1>x</h1>'), true);
  assert.equal(isExplicitlyUnsafeUrl('https://example.com'), false);
});

test('validateQuestionInput rejects empty/short inputs and accepts valid questions', () => {
  const invalid = validateQuestionInput({
    title: 'Hi',
    body: 'Short',
    category: 'unknown',
    authorName: '',
    neighborhood: '',
    residentYears: -1,
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.title);
  assert.ok(invalid.errors.body);
  assert.ok(invalid.errors.category);
  assert.ok(invalid.errors.authorName);
  assert.ok(invalid.errors.residentYears);

  const valid = validateQuestionInput({
    title: 'Good independent Toyota mechanic near Cedar Park?',
    body: 'Looking for an honest garage for a 90k mile service without dealership markup.',
    category: 'local-services',
    authorName: 'Nadia K.',
    neighborhood: 'Cedar Park',
    residentYears: 7,
  });
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.errors, {});
});

test('validateAnswerInput and validateSponsorInquiryInput enforce required fields', () => {
  assert.equal(
    validateAnswerInput({ body: 'Too', authorName: 'A', neighborhood: '', residentYears: 200 }).valid,
    false,
  );
  assert.equal(
    validateAnswerInput({
      body: 'We used Miller & Sons twice for boiler repairs — super fair pricing.',
      authorName: 'Tariq M.',
      neighborhood: 'Maple District',
      residentYears: 5,
    }).valid,
    true,
  );

  const badInquiry = validateSponsorInquiryInput({
    businessName: 'A',
    contactName: '',
    email: 'not-an-email',
    category: 'home-trades',
    neighborhood: 'Maple District',
    websiteUrl: 'javascript:void(0)',
    message: 'Too short',
  });
  assert.equal(badInquiry.valid, false);
  assert.ok(badInquiry.errors.email);
  assert.ok(badInquiry.errors.websiteUrl);
  assert.ok(badInquiry.errors.message);
});

test('filterAndSortQuestions pins first, filters by category and search, and sorts by helpful', () => {
  const makeQuestion = (overrides: Partial<QuestionItem>): QuestionItem => ({
    id: 1,
    title: 'Best plumber on Maple Ave?',
    body: 'Need help with a leaky pipe.',
    category: 'home-trades',
    neighborhood: 'Maple District',
    isPinned: false,
    createdAt: '2026-12-10T10:00:00.000Z',
    author: { id: 1, name: 'Elena', neighborhood: 'Maple District', residentYears: 6, isVerified: true },
    answers: [],
    ...overrides,
  });

  const q1 = makeQuestion({
    id: 1,
    title: 'Oldest but pinned',
    isPinned: true,
    createdAt: '2026-12-01T10:00:00.000Z',
  });
  const q2 = makeQuestion({
    id: 2,
    title: 'New bakery worth trying?',
    category: 'food-dining',
    createdAt: '2026-12-12T10:00:00.000Z',
    answers: [
      {
        id: 10,
        questionId: 2,
        body: 'Their cardamom buns are unbeatable.',
        helpfulCount: 14,
        hasVotedHelpful: false,
        createdAt: '2026-12-12T11:00:00.000Z',
        author: { id: 2, name: 'Omar', neighborhood: 'Cedar Park', residentYears: 4, isVerified: false },
      },
    ],
  });
  const q3 = makeQuestion({
    id: 3,
    title: 'Newest plumber recommendation',
    createdAt: '2026-12-13T10:00:00.000Z',
  });

  const recent = filterAndSortQuestions([q2, q3, q1], { sort: 'recent' });
  assert.deepEqual(
    recent.map((q) => q.id),
    [1, 3, 2],
  );

  const helpful = filterAndSortQuestions([q2, q3, q1], { sort: 'helpful' });
  assert.deepEqual(
    helpful.map((q) => q.id),
    [1, 2, 3],
  );

  const searchFood = filterAndSortQuestions([q1, q2, q3], { query: 'cardamom' });
  assert.deepEqual(
    searchFood.map((q) => q.id),
    [2],
  );

  const unanswered = filterAndSortQuestions([q1, q2, q3], { sort: 'unanswered' });
  assert.deepEqual(
    unanswered.map((q) => q.id),
    [1, 3],
  );

  const q4 = makeQuestion({
    id: 4,
    title: 'Best pharmacy in First Settlement?',
    neighborhood: 'First Settlement - New Cairo',
  });
  const byNeighborhood = filterAndSortQuestions([q1, q2, q3, q4], {
    neighborhood: 'First Settlement - New Cairo',
  });
  assert.deepEqual(
    byNeighborhood.map((q) => q.id),
    [4],
  );
});
