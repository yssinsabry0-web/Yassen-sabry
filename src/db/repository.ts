import { and, count, desc, eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  adminSettings,
  answers,
  helpfulVotes,
  neighbors,
  questions,
  sponsorInquiries,
  sponsors,
  users,
} from './schema.ts';
import type {
  AnswerItem,
  CategoryKey,
  CommunityStats,
  NeighborSummary,
  QuestionItem,
  SponsorInquiryItem,
  SponsorItem,
} from '../types.ts';
import { sanitizeSafeUrl } from '../lib/validation.ts';

const DB_ERROR_MESSAGE = 'Database request failed. Please try again shortly.';

let seedPromise: Promise<void> | null = null;

async function runSeedIfEmpty(): Promise<void> {
  const existing = await db.select({ value: count() }).from(questions);
  if ((existing[0]?.value ?? 0) > 0) {
    return;
  }

  const seedNeighbors = [
    {
      clientId: 'seed_neighbor_amira',
      name: 'Amira Mansour',
      neighborhood: 'Maple District',
      residentYears: 11,
      isVerified: true,
    },
    {
      clientId: 'seed_neighbor_david',
      name: 'David Kowalski',
      neighborhood: 'Cedar Park',
      residentYears: 8,
      isVerified: true,
    },
    {
      clientId: 'seed_neighbor_hana',
      name: 'Hana Al-Rashid',
      neighborhood: 'Old Town Square',
      residentYears: 5,
      isVerified: true,
    },
    {
      clientId: 'seed_neighbor_marcus',
      name: 'Marcus Reid',
      neighborhood: 'Riverside Commons',
      residentYears: 3,
      isVerified: false,
    },
    {
      clientId: 'seed_neighbor_claire',
      name: 'Claire Lindqvist',
      neighborhood: 'Oakridge Heights',
      residentYears: 14,
      isVerified: true,
    },
    {
      clientId: 'seed_neighbor_tariq',
      name: 'Tariq Haddad',
      neighborhood: 'Maple District',
      residentYears: 2,
      isVerified: false,
    },
  ];

  const insertedNeighbors: Record<string, number> = {};
  for (const n of seedNeighbors) {
    const rows = await db
      .insert(neighbors)
      .values(n)
      .onConflictDoUpdate({
        target: neighbors.clientId,
        set: { name: n.name },
      })
      .returning({ id: neighbors.id });
    insertedNeighbors[n.clientId] = rows[0]!.id;
  }

  const now = Date.now();
  const hoursAgo = (h: number) => new Date(now - h * 3600 * 1000);

  const q1 = await db
    .insert(questions)
    .values({
      neighborId: insertedNeighbors['seed_neighbor_amira']!,
      title: 'Who is your go-to licensed electrician for older 1940s plaster homes?',
      body: 'We need a 200-amp panel upgrade and two grounded outlets added in our dining room without tearing up the original crown molding. Looking for someone neat, insured, and transparent on permits.',
      category: 'home-trades',
      neighborhood: 'Maple District',
      isPinned: true,
      createdAt: hoursAgo(28),
    })
    .returning();

  const q2 = await db
    .insert(questions)
    .values({
      neighborId: insertedNeighbors['seed_neighbor_marcus']!,
      title: 'Is Saffron & Cedar Bakery on Elm worth the Saturday morning wait?',
      body: 'Passed by twice and saw a line down the block at 8:30 AM. Thinking of picking up pastries for family visiting this weekend — what should we pre-order or skip?',
      category: 'food-dining',
      neighborhood: 'Old Town Square',
      isPinned: false,
      createdAt: hoursAgo(14),
    })
    .returning();

  const q3 = await db
    .insert(questions)
    .values({
      neighborId: insertedNeighbors['seed_neighbor_tariq']!,
      title: 'Pediatric dentist in Cedar Park or Maple District who is great with anxious toddlers?',
      body: 'Our 3-year-old had a rough first checkup elsewhere. Hoping for a calm practice that lets parents stay beside the chair and explains things patiently.',
      category: 'health-wellness',
      neighborhood: 'Cedar Park',
      isPinned: false,
      createdAt: hoursAgo(9),
    })
    .returning();

  const q4 = await db
    .insert(questions)
    .values({
      neighborId: insertedNeighbors['seed_neighbor_hana']!,
      title: 'After-school robotics or woodworking clubs near Oakridge Elementary?',
      body: 'Looking for a Tuesday/Thursday program for a 9-year-old who loves building things. Ideally walkable or offering a pickup shuttle from Oakridge.',
      category: 'schools-family',
      neighborhood: 'Oakridge Heights',
      isPinned: false,
      createdAt: hoursAgo(5),
    })
    .returning();

  const q5 = await db
    .insert(questions)
    .values({
      neighborId: insertedNeighbors['seed_neighbor_david']!,
      title: 'Honest independent tailor for wool coat relining?',
      body: 'Have a winter overcoat whose lining split at the shoulder. Prefer a local shop that actually does the stitching in-house rather than sending it out.',
      category: 'local-services',
      neighborhood: 'Maple District',
      isPinned: false,
      createdAt: hoursAgo(2),
    })
    .returning();

  await db.insert(answers).values([
    {
      questionId: q1[0]!.id,
      neighborId: insertedNeighbors['seed_neighbor_claire']!,
      body: 'Call Brennan & Sons Electric (ask for Luis). They rewired our 1938 colonial on Birch Lane last autumn, fished every cable through the basement without cutting a single plaster wall, and handled the city inspection end-to-end. Total was $3,400 including permit.',
      helpfulCount: 19,
      createdAt: hoursAgo(24),
    },
    {
      questionId: q1[0]!.id,
      neighborId: insertedNeighbors['seed_neighbor_david']!,
      body: 'Seconding Brennan & Sons — they also upgraded our detached garage sub-panel. Not the cheapest quote we got, but zero surprises on the invoice and they showed up at 8:00 AM sharp.',
      helpfulCount: 11,
      createdAt: hoursAgo(20),
    },
    {
      questionId: q2[0]!.id,
      neighborId: insertedNeighbors['seed_neighbor_hana']!,
      body: 'Absolutely worth it, especially the pistachio-orange blossom kouign-amann and the za’atar focaccia loaves. Pro tip: they take WhatsApp/phone box pre-orders on Thursdays so you can walk straight to the pickup window on Saturday.',
      helpfulCount: 15,
      createdAt: hoursAgo(12),
    },
    {
      questionId: q2[0]!.id,
      neighborId: insertedNeighbors['seed_neighbor_amira']!,
      body: 'Go around 7:40 AM if you want warm cardamom knots — by 9:15 they usually sell out of the savory trays. Coffee is solid too.',
      helpfulCount: 8,
      createdAt: hoursAgo(10),
    },
    {
      questionId: q3[0]!.id,
      neighborId: insertedNeighbors['seed_neighbor_amira']!,
      body: 'Dr. Noor Farouk at Willow Grove Pediatric Dental is wonderful. Both of our kids went there from age two. They let toddlers hold the little mirror first and never rush a cleaning.',
      helpfulCount: 12,
      createdAt: hoursAgo(7),
    },
    {
      questionId: q4[0]!.id,
      neighborId: insertedNeighbors['seed_neighbor_claire']!,
      body: 'The Maker Barn behind the public library runs a Thursday Maker Studio for ages 8–11. Small groups (10 kids max) and they send real hand-tool projects home every month. Registration opens the first Monday of each term.',
      helpfulCount: 6,
      createdAt: hoursAgo(3),
    },
  ]);

  const existingSponsors = await db.select({ value: count() }).from(sponsors);
  if ((existingSponsors[0]?.value ?? 0) === 0) {
    await db.insert(sponsors).values({
      businessName: 'Alder & Copper Plumbing Co.',
      category: 'home-trades',
      tagline: 'Same-day boiler, water heater & copper repipe specialists serving Maple & Cedar since 2011.',
      description:
        'Family-run, licensed master plumbers with upfront flat-rate quotes and zero weekend dispatch surcharges for local residents.',
      offerText: 'Mention NeighborKnow for $45 off any winter heating tune-up.',
      websiteUrl: 'https://aldercopper.example.com',
      phone: '(555) 234-8890',
      neighborhood: 'Maple District & Cedar Park',
      isActive: true,
    });
  }

  const existingInquiries = await db.select({ value: count() }).from(sponsorInquiries);
  if ((existingInquiries[0]?.value ?? 0) === 0) {
    await db.insert(sponsorInquiries).values({
      businessName: 'Linden Street Bicycle Workshop',
      contactName: 'Karim Zaki',
      email: 'karim@lindenbikes.example.com',
      phone: '(555) 890-1142',
      category: 'local-services',
      neighborhood: 'Old Town Square',
      websiteUrl: 'https://lindenbikes.example.com',
      message:
        'We run a full-service neighborhood bike repair & kids trade-in shop on Linden St. Would love to sponsor the spring tune-up slot for April and offer neighbors a free safety check.',
      status: 'pending',
    });
  }
}

export async function ensureSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeedIfEmpty().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  await seedPromise;
}

export async function syncFirebaseUser(params: {
  uid: string;
  email: string;
  displayName?: string | null;
  clientId?: string;
  neighborhood?: string;
  residentYears?: number;
}) {
  try {
    const userRows = await db
      .insert(users)
      .values({
        uid: params.uid,
        email: params.email,
        displayName: params.displayName ?? null,
        neighborhood: params.neighborhood ?? 'Maple District',
        residentYears: params.residentYears ?? 1,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: params.email,
          displayName: params.displayName ?? undefined,
        },
      })
      .returning();

    const user = userRows[0]!;
    const effectiveClientId = params.clientId?.trim() || `firebase_${params.uid}`;
    const displayName =
      params.displayName?.trim() || params.email.split('@')[0] || 'Neighbor';

    const neighborRows = await db
      .insert(neighbors)
      .values({
        clientId: effectiveClientId,
        userUid: params.uid,
        name: displayName,
        neighborhood: params.neighborhood?.trim() || user.neighborhood || 'Maple District',
        residentYears: params.residentYears ?? user.residentYears ?? 1,
      })
      .onConflictDoUpdate({
        target: neighbors.clientId,
        set: {
          userUid: params.uid,
          name: displayName,
        },
      })
      .returning();

    return { user, neighbor: neighborRows[0]! };
  } catch (error) {
    console.error('Failed to sync Firebase user:', error);
    throw new Error(DB_ERROR_MESSAGE, { cause: error });
  }
}

export async function upsertNeighborProfile(params: {
  clientId: string;
  userUid?: string | null;
  name: string;
  neighborhood: string;
  residentYears: number;
}) {
  try {
    const cleanYears = Math.max(0, Math.min(95, Math.floor(params.residentYears)));
    const rows = await db
      .insert(neighbors)
      .values({
        clientId: params.clientId,
        userUid: params.userUid ?? null,
        name: params.name.trim(),
        neighborhood: params.neighborhood.trim(),
        residentYears: cleanYears,
      })
      .onConflictDoUpdate({
        target: neighbors.clientId,
        // Intentionally never updates isVerified from public writes
        set: {
          name: params.name.trim(),
          neighborhood: params.neighborhood.trim(),
          residentYears: cleanYears,
          ...(params.userUid ? { userUid: params.userUid } : {}),
        },
      })
      .returning();

    return rows[0]!;
  } catch (error) {
    console.error('Failed to upsert neighbor profile:', error);
    throw new Error(DB_ERROR_MESSAGE, { cause: error });
  }
}

export async function getFeedData(clientId?: string): Promise<{
  questions: QuestionItem[];
  sponsors: SponsorItem[];
  stats: CommunityStats;
}> {
  try {
    await ensureSeeded();

    const [allQuestions, allAnswers, allNeighbors, activeSponsors, clientVotes] =
      await Promise.all([
        db.select().from(questions).orderBy(desc(questions.isPinned), desc(questions.createdAt)),
        db.select().from(answers).orderBy(desc(answers.helpfulCount), answers.createdAt),
        db.select().from(neighbors),
        db
          .select()
          .from(sponsors)
          .where(eq(sponsors.isActive, true))
          .orderBy(desc(sponsors.createdAt)),
        clientId
          ? db.select({ answerId: helpfulVotes.answerId }).from(helpfulVotes).where(eq(helpfulVotes.clientId, clientId))
          : Promise.resolve([]),
      ]);

    const neighborMap = new Map(allNeighbors.map((n) => [n.id, n]));
    const votedAnswerIds = new Set(clientVotes.map((v) => v.answerId));

    const answersByQuestion = new Map<number, AnswerItem[]>();
    for (const ans of allAnswers) {
      const author = neighborMap.get(ans.neighborId);
      if (!author) continue;
      const list = answersByQuestion.get(ans.questionId) ?? [];
      list.push({
        id: ans.id,
        questionId: ans.questionId,
        body: ans.body,
        helpfulCount: ans.helpfulCount,
        hasVotedHelpful: votedAnswerIds.has(ans.id),
        createdAt: ans.createdAt.toISOString(),
        author: {
          id: author.id,
          name: author.name,
          neighborhood: author.neighborhood,
          residentYears: author.residentYears,
          isVerified: author.isVerified,
        },
      });
      answersByQuestion.set(ans.questionId, list);
    }

    const mappedQuestions: QuestionItem[] = [];
    for (const q of allQuestions) {
      const author = neighborMap.get(q.neighborId);
      if (!author) continue;
      mappedQuestions.push({
        id: q.id,
        title: q.title,
        body: q.body,
        category: q.category as CategoryKey,
        neighborhood: q.neighborhood,
        isPinned: q.isPinned,
        createdAt: q.createdAt.toISOString(),
        author: {
          id: author.id,
          name: author.name,
          neighborhood: author.neighborhood,
          residentYears: author.residentYears,
          isVerified: author.isVerified,
        },
        answers: answersByQuestion.get(q.id) ?? [],
      });
    }

    const mappedSponsors: SponsorItem[] = activeSponsors.map((s) => ({
      id: s.id,
      businessName: s.businessName,
      category: s.category as CategoryKey,
      tagline: s.tagline,
      description: s.description,
      offerText: s.offerText,
      websiteUrl: sanitizeSafeUrl(s.websiteUrl),
      phone: s.phone,
      neighborhood: s.neighborhood,
      isActive: s.isActive,
      createdAt: s.createdAt.toISOString(),
    }));

    const verifiedNeighbors = allNeighbors.filter((n) => n.isVerified).length;

    return {
      questions: mappedQuestions,
      sponsors: mappedSponsors,
      stats: {
        totalQuestions: mappedQuestions.length,
        totalAnswers: allAnswers.length,
        verifiedNeighbors,
        activeSponsors: mappedSponsors.length,
      },
    };
  } catch (error) {
    console.error('Failed to fetch feed data:', error);
    throw new Error(DB_ERROR_MESSAGE, { cause: error });
  }
}

export async function createQuestionRecord(params: {
  clientId: string;
  userUid?: string | null;
  authorName: string;
  neighborhood: string;
  residentYears: number;
  title: string;
  body: string;
  category: CategoryKey;
}): Promise<QuestionItem> {
  try {
    const neighbor = await upsertNeighborProfile({
      clientId: params.clientId,
      userUid: params.userUid,
      name: params.authorName,
      neighborhood: params.neighborhood,
      residentYears: params.residentYears,
    });

    const rows = await db
      .insert(questions)
      .values({
        neighborId: neighbor.id,
        title: params.title.trim(),
        body: params.body.trim(),
        category: params.category,
        neighborhood: params.neighborhood.trim(),
        isPinned: false,
      })
      .returning();

    const created = rows[0]!;
    return {
      id: created.id,
      title: created.title,
      body: created.body,
      category: created.category as CategoryKey,
      neighborhood: created.neighborhood,
      isPinned: created.isPinned,
      createdAt: created.createdAt.toISOString(),
      author: {
        id: neighbor.id,
        name: neighbor.name,
        neighborhood: neighbor.neighborhood,
        residentYears: neighbor.residentYears,
        isVerified: neighbor.isVerified,
      },
      answers: [],
    };
  } catch (error) {
    console.error('Failed to create question:', error);
    throw new Error(DB_ERROR_MESSAGE, { cause: error });
  }
}

export async function createAnswerRecord(params: {
  questionId: number;
  clientId: string;
  userUid?: string | null;
  authorName: string;
  neighborhood: string;
  residentYears: number;
  body: string;
}): Promise<AnswerItem | null> {
  try {
    const existingQ = await db
      .select({ id: questions.id })
      .from(questions)
      .where(eq(questions.id, params.questionId));
    if (existingQ.length === 0) return null;

    const neighbor = await upsertNeighborProfile({
      clientId: params.clientId,
      userUid: params.userUid,
      name: params.authorName,
      neighborhood: params.neighborhood,
      residentYears: params.residentYears,
    });

    const rows = await db
      .insert(answers)
      .values({
        questionId: params.questionId,
        neighborId: neighbor.id,
        body: params.body.trim(),
        helpfulCount: 0,
      })
      .returning();

    const created = rows[0]!;
    return {
      id: created.id,
      questionId: created.questionId,
      body: created.body,
      helpfulCount: created.helpfulCount,
      hasVotedHelpful: false,
      createdAt: created.createdAt.toISOString(),
      author: {
        id: neighbor.id,
        name: neighbor.name,
        neighborhood: neighbor.neighborhood,
        residentYears: neighbor.residentYears,
        isVerified: neighbor.isVerified,
      },
    };
  } catch (error) {
    console.error('Failed to create answer:', error);
    throw new Error(DB_ERROR_MESSAGE, { cause: error });
  }
}

export async function toggleHelpfulVote(params: {
  answerId: number;
  clientId: string;
}): Promise<{ answerId: number; helpfulCount: number; hasVotedHelpful: boolean } | null> {
  try {
    const existingAnswer = await db
      .select({ id: answers.id, helpfulCount: answers.helpfulCount })
      .from(answers)
      .where(eq(answers.id, params.answerId));
    if (existingAnswer.length === 0) return null;

    const existingVote = await db
      .select({ id: helpfulVotes.id })
      .from(helpfulVotes)
      .where(
        and(
          eq(helpfulVotes.answerId, params.answerId),
          eq(helpfulVotes.clientId, params.clientId),
        ),
      );

    let hasVotedHelpful: boolean;
    let delta: number;

    if (existingVote.length > 0) {
      await db.delete(helpfulVotes).where(eq(helpfulVotes.id, existingVote[0]!.id));
      hasVotedHelpful = false;
      delta = -1;
    } else {
      await db
        .insert(helpfulVotes)
        .values({ answerId: params.answerId, clientId: params.clientId })
        .onConflictDoNothing();
      hasVotedHelpful = true;
      delta = 1;
    }

    const updated = await db
      .update(answers)
      .set({
        helpfulCount: sql`GREATEST(0, ${answers.helpfulCount} + ${delta})`,
      })
      .where(eq(answers.id, params.answerId))
      .returning({ helpfulCount: answers.helpfulCount });

    return {
      answerId: params.answerId,
      helpfulCount: updated[0]?.helpfulCount ?? existingAnswer[0]!.helpfulCount,
      hasVotedHelpful,
    };
  } catch (error) {
    console.error('Failed to toggle helpful vote:', error);
    throw new Error(DB_ERROR_MESSAGE, { cause: error });
  }
}

export async function createSponsorInquiryRecord(params: {
  businessName: string;
  contactName: string;
  email: string;
  phone?: string;
  category: CategoryKey;
  neighborhood: string;
  websiteUrl?: string;
  message: string;
}): Promise<SponsorInquiryItem> {
  try {
    const rows = await db
      .insert(sponsorInquiries)
      .values({
        businessName: params.businessName.trim(),
        contactName: params.contactName.trim(),
        email: params.email.trim(),
        phone: params.phone?.trim() || null,
        category: params.category,
        neighborhood: params.neighborhood.trim(),
        websiteUrl: sanitizeSafeUrl(params.websiteUrl),
        message: params.message.trim(),
        status: 'pending',
      })
      .returning();

    const row = rows[0]!;
    return {
      id: row.id,
      businessName: row.businessName,
      contactName: row.contactName,
      email: row.email,
      phone: row.phone,
      category: row.category as CategoryKey,
      neighborhood: row.neighborhood,
      websiteUrl: row.websiteUrl,
      message: row.message,
      status: row.status as SponsorInquiryItem['status'],
      createdAt: row.createdAt.toISOString(),
    };
  } catch (error) {
    console.error('Failed to create sponsor inquiry:', error);
    throw new Error(DB_ERROR_MESSAGE, { cause: error });
  }
}

export async function getClaimedAdminHash(): Promise<string | null> {
  try {
    const rows = await db
      .select({ value: adminSettings.value })
      .from(adminSettings)
      .where(eq(adminSettings.key, 'admin_passphrase_hash'));
    return rows[0]?.value ?? null;
  } catch (error) {
    console.error('Failed to read admin passphrase setting:', error);
    throw new Error(DB_ERROR_MESSAGE, { cause: error });
  }
}

export async function claimAdminPassphraseHash(hash: string): Promise<boolean> {
  try {
    const inserted = await db
      .insert(adminSettings)
      .values({
        key: 'admin_passphrase_hash',
        value: hash,
      })
      .onConflictDoNothing({ target: adminSettings.key })
      .returning({ id: adminSettings.id });
    return inserted.length > 0;
  } catch (error) {
    console.error('Failed to claim admin passphrase:', error);
    throw new Error(DB_ERROR_MESSAGE, { cause: error });
  }
}

export async function getAdminOverviewData(): Promise<{
  questions: QuestionItem[];
  neighbors: NeighborSummary[];
  sponsors: SponsorItem[];
  inquiries: SponsorInquiryItem[];
}> {
  try {
    await ensureSeeded();

    const [feed, allNeighbors, allSponsors, allInquiries, allAnswers, allQuestions] =
      await Promise.all([
        getFeedData(),
        db.select().from(neighbors).orderBy(desc(neighbors.isVerified), desc(neighbors.residentYears)),
        db.select().from(sponsors).orderBy(desc(sponsors.isActive), desc(sponsors.createdAt)),
        db.select().from(sponsorInquiries).orderBy(desc(sponsorInquiries.createdAt)),
        db.select().from(answers),
        db.select().from(questions),
      ]);

    const qCountByNeighbor = new Map<number, number>();
    for (const q of allQuestions) {
      qCountByNeighbor.set(q.neighborId, (qCountByNeighbor.get(q.neighborId) ?? 0) + 1);
    }

    const aCountByNeighbor = new Map<number, number>();
    const helpfulByNeighbor = new Map<number, number>();
    for (const a of allAnswers) {
      aCountByNeighbor.set(a.neighborId, (aCountByNeighbor.get(a.neighborId) ?? 0) + 1);
      helpfulByNeighbor.set(
        a.neighborId,
        (helpfulByNeighbor.get(a.neighborId) ?? 0) + a.helpfulCount,
      );
    }

    return {
      questions: feed.questions,
      neighbors: allNeighbors.map((n) => ({
        id: n.id,
        clientId: n.clientId,
        name: n.name,
        neighborhood: n.neighborhood,
        residentYears: n.residentYears,
        isVerified: n.isVerified,
        createdAt: n.createdAt.toISOString(),
        questionCount: qCountByNeighbor.get(n.id) ?? 0,
        answerCount: aCountByNeighbor.get(n.id) ?? 0,
        helpfulTotal: helpfulByNeighbor.get(n.id) ?? 0,
      })),
      sponsors: allSponsors.map((s) => ({
        id: s.id,
        businessName: s.businessName,
        category: s.category as CategoryKey,
        tagline: s.tagline,
        description: s.description,
        offerText: s.offerText,
        websiteUrl: sanitizeSafeUrl(s.websiteUrl),
        phone: s.phone,
        neighborhood: s.neighborhood,
        isActive: s.isActive,
        createdAt: s.createdAt.toISOString(),
      })),
      inquiries: allInquiries.map((inq) => ({
        id: inq.id,
        businessName: inq.businessName,
        contactName: inq.contactName,
        email: inq.email,
        phone: inq.phone,
        category: inq.category as CategoryKey,
        neighborhood: inq.neighborhood,
        websiteUrl: sanitizeSafeUrl(inq.websiteUrl),
        message: inq.message,
        status: inq.status as SponsorInquiryItem['status'],
        createdAt: inq.createdAt.toISOString(),
      })),
    };
  } catch (error) {
    console.error('Failed to fetch admin overview:', error);
    throw new Error(DB_ERROR_MESSAGE, { cause: error });
  }
}

export async function setQuestionPinned(id: number, isPinned: boolean) {
  try {
    const rows = await db
      .update(questions)
      .set({ isPinned })
      .where(eq(questions.id, id))
      .returning({ id: questions.id, isPinned: questions.isPinned });
    return rows[0] ?? null;
  } catch (error) {
    console.error('Failed to update pin status:', error);
    throw new Error(DB_ERROR_MESSAGE, { cause: error });
  }
}

export async function deleteQuestionById(id: number): Promise<boolean> {
  try {
    const rows = await db
      .delete(questions)
      .where(eq(questions.id, id))
      .returning({ id: questions.id });
    return rows.length > 0;
  } catch (error) {
    console.error('Failed to delete question:', error);
    throw new Error(DB_ERROR_MESSAGE, { cause: error });
  }
}

export async function deleteAnswerById(id: number): Promise<boolean> {
  try {
    const rows = await db
      .delete(answers)
      .where(eq(answers.id, id))
      .returning({ id: answers.id });
    return rows.length > 0;
  } catch (error) {
    console.error('Failed to delete answer:', error);
    throw new Error(DB_ERROR_MESSAGE, { cause: error });
  }
}

export async function setNeighborVerified(id: number, isVerified: boolean) {
  try {
    const rows = await db
      .update(neighbors)
      .set({ isVerified })
      .where(eq(neighbors.id, id))
      .returning({ id: neighbors.id, isVerified: neighbors.isVerified, userUid: neighbors.userUid });
    const row = rows[0];
    if (!row) return null;
    if (row.userUid) {
      await db.update(users).set({ isVerified }).where(eq(users.uid, row.userUid));
    }
    return { id: row.id, isVerified: row.isVerified };
  } catch (error) {
    console.error('Failed to update verified badge:', error);
    throw new Error(DB_ERROR_MESSAGE, { cause: error });
  }
}

export async function createSponsorRecord(params: {
  businessName: string;
  category: CategoryKey;
  tagline: string;
  description: string;
  offerText?: string;
  websiteUrl?: string;
  phone?: string;
  neighborhood: string;
  isActive?: boolean;
}): Promise<SponsorItem> {
  try {
    const rows = await db
      .insert(sponsors)
      .values({
        businessName: params.businessName.trim(),
        category: params.category,
        tagline: params.tagline.trim(),
        description: params.description.trim(),
        offerText: params.offerText?.trim() || null,
        websiteUrl: sanitizeSafeUrl(params.websiteUrl),
        phone: params.phone?.trim() || null,
        neighborhood: params.neighborhood.trim(),
        isActive: params.isActive ?? true,
      })
      .returning();

    const row = rows[0]!;
    return {
      id: row.id,
      businessName: row.businessName,
      category: row.category as CategoryKey,
      tagline: row.tagline,
      description: row.description,
      offerText: row.offerText,
      websiteUrl: row.websiteUrl,
      phone: row.phone,
      neighborhood: row.neighborhood,
      isActive: row.isActive,
      createdAt: row.createdAt.toISOString(),
    };
  } catch (error) {
    console.error('Failed to create sponsor:', error);
    throw new Error(DB_ERROR_MESSAGE, { cause: error });
  }
}

export async function setSponsorActive(id: number, isActive: boolean) {
  try {
    const rows = await db
      .update(sponsors)
      .set({ isActive })
      .where(eq(sponsors.id, id))
      .returning({ id: sponsors.id, isActive: sponsors.isActive });
    return rows[0] ?? null;
  } catch (error) {
    console.error('Failed to toggle sponsor active:', error);
    throw new Error(DB_ERROR_MESSAGE, { cause: error });
  }
}

export async function deleteSponsorById(id: number): Promise<boolean> {
  try {
    const rows = await db
      .delete(sponsors)
      .where(eq(sponsors.id, id))
      .returning({ id: sponsors.id });
    return rows.length > 0;
  } catch (error) {
    console.error('Failed to delete sponsor:', error);
    throw new Error(DB_ERROR_MESSAGE, { cause: error });
  }
}

export async function setInquiryStatus(
  id: number,
  status: SponsorInquiryItem['status'],
) {
  try {
    const rows = await db
      .update(sponsorInquiries)
      .set({ status })
      .where(eq(sponsorInquiries.id, id))
      .returning({ id: sponsorInquiries.id, status: sponsorInquiries.status });
    return rows[0] ?? null;
  } catch (error) {
    console.error('Failed to update sponsor inquiry status:', error);
    throw new Error(DB_ERROR_MESSAGE, { cause: error });
  }
}

export async function approveInquiryToSponsor(id: number): Promise<SponsorItem | null> {
  try {
    const rows = await db
      .select()
      .from(sponsorInquiries)
      .where(eq(sponsorInquiries.id, id));
    const inquiry = rows[0];
    if (!inquiry) return null;

    const tagline =
      inquiry.message.length > 110
        ? `${inquiry.message.slice(0, 107).trim()}...`
        : inquiry.message;

    const createdSponsor = await createSponsorRecord({
      businessName: inquiry.businessName,
      category: inquiry.category as CategoryKey,
      tagline,
      description: inquiry.message,
      websiteUrl: inquiry.websiteUrl ?? undefined,
      phone: inquiry.phone ?? undefined,
      neighborhood: inquiry.neighborhood,
      isActive: true,
    });

    await db
      .update(sponsorInquiries)
      .set({ status: 'approved' })
      .where(eq(sponsorInquiries.id, id));

    return createdSponsor;
  } catch (error) {
    console.error('Failed to approve inquiry into sponsor:', error);
    throw new Error(DB_ERROR_MESSAGE, { cause: error });
  }
}
