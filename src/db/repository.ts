import { and, asc, count, desc, eq, sql } from 'drizzle-orm';
import { db, getDbConnectionMode } from './index.ts';
import {
  adminSettings,
  answers,
  helpfulVotes,
  neighborhoods,
  neighbors,
  questions,
  sponsorInquiries,
  sponsors,
  users,
} from './schema.ts';
import { encodeFilterEq, supabaseRest } from './supabaseRest.ts';
import {
  DEFAULT_NEIGHBORHOOD_NAME,
  DEFAULT_NEIGHBORHOOD_SLUG,
  type AnswerItem,
  type CategoryKey,
  type CommunityStats,
  type NeighborhoodItem,
  type NeighborSummary,
  type QuestionItem,
  type SponsorInquiryItem,
  type SponsorItem,
} from '../types.ts';
import { sanitizeSafeUrl } from '../lib/validation.ts';

const DB_ERROR_MESSAGE = 'Database request failed. Please try again shortly.';

let seedPromise: Promise<void> | null = null;

function slugifyNeighborhood(name: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || DEFAULT_NEIGHBORHOOD_SLUG;
}

// Raw snake_case row types returned by Supabase PostgREST
interface SbNeighborhoodRow {
  id: number;
  slug: string;
  name: string;
  city: string;
  is_default: boolean;
  created_at: string;
}
interface SbUserRow {
  id: number;
  uid: string;
  email: string;
  display_name: string | null;
  neighborhood: string | null;
  resident_years: number;
  is_verified: boolean;
  created_at: string;
}
interface SbNeighborRow {
  id: number;
  client_id: string;
  user_uid: string | null;
  name: string;
  neighborhood: string;
  resident_years: number;
  is_verified: boolean;
  created_at: string;
}
interface SbQuestionRow {
  id: number;
  neighbor_id: number;
  title: string;
  body: string;
  category: string;
  neighborhood: string;
  is_pinned: boolean;
  created_at: string;
}
interface SbAnswerRow {
  id: number;
  question_id: number;
  neighbor_id: number;
  body: string;
  helpful_count: number;
  created_at: string;
}
interface SbHelpfulVoteRow {
  id: number;
  answer_id: number;
  client_id: string;
}
interface SbSponsorRow {
  id: number;
  business_name: string;
  category: string;
  tagline: string;
  description: string;
  offer_text: string | null;
  website_url: string | null;
  phone: string | null;
  neighborhood: string;
  is_active: boolean;
  created_at: string;
}
interface SbInquiryRow {
  id: number;
  business_name: string;
  contact_name: string;
  email: string;
  phone: string | null;
  category: string;
  neighborhood: string;
  website_url: string | null;
  message: string;
  status: string;
  created_at: string;
}
interface SbAdminSettingRow {
  id: number;
  key: string;
  value: string;
}

function useSupabaseRest(): boolean {
  const mode = getDbConnectionMode();
  if (mode === 'unconfigured') {
    throw new Error(
      'Database is not configured. Provide SQL_HOST/SQL_USER/SQL_PASSWORD/SQL_DB_NAME or SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY.',
    );
  }
  return mode === 'supabase-rest';
}

async function ensureNeighborhoodExistsInPostgres(name: string): Promise<void> {
  const trimmed = name.trim();
  if (!trimmed) return;
  await db
    .insert(neighborhoods)
    .values({
      slug: slugifyNeighborhood(trimmed),
      name: trimmed,
      city: trimmed.includes('New Cairo') ? 'New Cairo' : 'Local',
      isDefault: trimmed === DEFAULT_NEIGHBORHOOD_NAME,
    })
    .onConflictDoNothing();
}

async function ensureNeighborhoodExistsInSupabase(name: string): Promise<void> {
  const trimmed = name.trim();
  if (!trimmed) return;
  await supabaseRest<SbNeighborhoodRow[]>('neighborhoods', {
    method: 'POST',
    query: { on_conflict: 'slug' },
    prefer: 'resolution=ignore-duplicates,return=minimal',
    body: {
      slug: slugifyNeighborhood(trimmed),
      name: trimmed,
      city: trimmed.includes('New Cairo') ? 'New Cairo' : 'Local',
      is_default: trimmed === DEFAULT_NEIGHBORHOOD_NAME,
    },
  });
}

async function runSeedIfEmptyPostgres(): Promise<void> {
  // Always guarantee at least the default neighborhood exists so "Neighborhood not found" never occurs
  const existingNeighborhoods = await db.select({ value: count() }).from(neighborhoods);
  if ((existingNeighborhoods[0]?.value ?? 0) === 0) {
    await db
      .insert(neighborhoods)
      .values({
        slug: DEFAULT_NEIGHBORHOOD_SLUG,
        name: DEFAULT_NEIGHBORHOOD_NAME,
        city: 'New Cairo',
        isDefault: true,
      })
      .onConflictDoNothing();
  }

  const existing = await db.select({ value: count() }).from(questions);
  if ((existing[0]?.value ?? 0) > 0) {
    // Also ensure any neighborhoods referenced by existing questions are listed in neighborhoods table
    const qNeighborhoods = await db
      .selectDistinct({ neighborhood: questions.neighborhood })
      .from(questions);
    for (const row of qNeighborhoods) {
      await ensureNeighborhoodExistsInPostgres(row.neighborhood);
    }
    return;
  }

  const seedNeighborhoods = [
    {
      slug: DEFAULT_NEIGHBORHOOD_SLUG,
      name: DEFAULT_NEIGHBORHOOD_NAME,
      city: 'New Cairo',
      isDefault: true,
    },
    { slug: 'fifth-settlement-new-cairo', name: 'Fifth Settlement - New Cairo', city: 'New Cairo', isDefault: false },
    { slug: 'maadi-degla', name: 'Maadi Degla', city: 'Cairo', isDefault: false },
    { slug: 'zamalek', name: 'Zamalek', city: 'Cairo', isDefault: false },
  ];
  for (const nb of seedNeighborhoods) {
    await db.insert(neighborhoods).values(nb).onConflictDoNothing();
  }

  const seedNeighbors = [
    {
      clientId: 'seed_neighbor_amira',
      name: 'Amira Mansour',
      neighborhood: DEFAULT_NEIGHBORHOOD_NAME,
      residentYears: 11,
      isVerified: true,
    },
    {
      clientId: 'seed_neighbor_david',
      name: 'David Kowalski',
      neighborhood: DEFAULT_NEIGHBORHOOD_NAME,
      residentYears: 8,
      isVerified: true,
    },
    {
      clientId: 'seed_neighbor_hana',
      name: 'Hana Al-Rashid',
      neighborhood: 'Fifth Settlement - New Cairo',
      residentYears: 5,
      isVerified: true,
    },
    {
      clientId: 'seed_neighbor_marcus',
      name: 'Marcus Reid',
      neighborhood: DEFAULT_NEIGHBORHOOD_NAME,
      residentYears: 3,
      isVerified: false,
    },
    {
      clientId: 'seed_neighbor_claire',
      name: 'Claire Lindqvist',
      neighborhood: 'Maadi Degla',
      residentYears: 14,
      isVerified: true,
    },
    {
      clientId: 'seed_neighbor_tariq',
      name: 'Tariq Haddad',
      neighborhood: DEFAULT_NEIGHBORHOOD_NAME,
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
      title: 'Who is your go-to licensed electrician for older villa wiring upgrades?',
      body: 'We need a main panel upgrade and grounded outlets added in our living room without damaging the plaster walls. Looking for someone neat, punctual, and transparent on pricing.',
      category: 'home-trades',
      neighborhood: DEFAULT_NEIGHBORHOOD_NAME,
      isPinned: true,
      createdAt: hoursAgo(28),
    })
    .returning();

  const q2 = await db
    .insert(questions)
    .values({
      neighborId: insertedNeighbors['seed_neighbor_marcus']!,
      title: 'Is Saffron & Cedar Bakery worth the Saturday morning wait?',
      body: 'Passed by twice and saw a line down the block at 8:30 AM. Thinking of picking up pastries for family visiting this weekend — what should we pre-order or skip?',
      category: 'food-dining',
      neighborhood: 'Fifth Settlement - New Cairo',
      isPinned: false,
      createdAt: hoursAgo(14),
    })
    .returning();

  const q3 = await db
    .insert(questions)
    .values({
      neighborId: insertedNeighbors['seed_neighbor_tariq']!,
      title: 'Pediatric dentist in First Settlement who is great with anxious toddlers?',
      body: 'Our 3-year-old had a rough first checkup elsewhere. Hoping for a calm practice that lets parents stay beside the chair and explains things patiently.',
      category: 'health-wellness',
      neighborhood: DEFAULT_NEIGHBORHOOD_NAME,
      isPinned: false,
      createdAt: hoursAgo(9),
    })
    .returning();

  const q4 = await db
    .insert(questions)
    .values({
      neighborId: insertedNeighbors['seed_neighbor_hana']!,
      title: 'After-school robotics or woodworking clubs near First Settlement?',
      body: 'Looking for a Tuesday/Thursday program for a 9-year-old who loves building things. Ideally nearby with small class sizes.',
      category: 'schools-family',
      neighborhood: DEFAULT_NEIGHBORHOOD_NAME,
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
      neighborhood: 'Maadi Degla',
      isPinned: false,
      createdAt: hoursAgo(2),
    })
    .returning();

  await db.insert(answers).values([
    {
      questionId: q1[0]!.id,
      neighborId: insertedNeighbors['seed_neighbor_claire']!,
      body: 'Call Eng. Karim & Sons Electric. They rewired our ground floor last autumn, fished every cable neatly without cutting extra channels, and gave an itemized quote before starting.',
      helpfulCount: 19,
      createdAt: hoursAgo(24),
    },
    {
      questionId: q1[0]!.id,
      neighborId: insertedNeighbors['seed_neighbor_david']!,
      body: 'Seconding Eng. Karim — they also upgraded our garden sub-panel. Zero surprises on the final bill and they showed up on time.',
      helpfulCount: 11,
      createdAt: hoursAgo(20),
    },
    {
      questionId: q2[0]!.id,
      neighborId: insertedNeighbors['seed_neighbor_hana']!,
      body: 'Absolutely worth it, especially the pistachio-orange blossom pastries and the za’atar focaccia loaves. Pro tip: they take box pre-orders on Thursdays for quick Saturday pickup.',
      helpfulCount: 15,
      createdAt: hoursAgo(12),
    },
    {
      questionId: q3[0]!.id,
      neighborId: insertedNeighbors['seed_neighbor_amira']!,
      body: 'Dr. Noor Farouk at Willow Grove Pediatric Dental is wonderful. Both of our kids went there from age two and never had a stressful visit.',
      helpfulCount: 12,
      createdAt: hoursAgo(7),
    },
    {
      questionId: q4[0]!.id,
      neighborId: insertedNeighbors['seed_neighbor_claire']!,
      body: 'The Maker Barn runs a Thursday Maker Studio for ages 8–11. Small groups (10 kids max) and real hands-on projects every month.',
      helpfulCount: 6,
      createdAt: hoursAgo(3),
    },
  ]);

  const existingSponsors = await db.select({ value: count() }).from(sponsors);
  if ((existingSponsors[0]?.value ?? 0) === 0) {
    await db.insert(sponsors).values({
      businessName: 'Alder & Copper Plumbing Co.',
      category: 'home-trades',
      tagline: 'Same-day boiler, water heater & copper repipe specialists serving New Cairo since 2014.',
      description:
        'Family-run, licensed master plumbers with upfront flat-rate quotes and zero weekend dispatch surcharges for local residents.',
      offerText: 'Mention NeighborKnow for 15% off any seasonal home plumbing checkup.',
      websiteUrl: 'https://aldercopper.example.com',
      phone: '(555) 234-8890',
      neighborhood: DEFAULT_NEIGHBORHOOD_NAME,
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
      neighborhood: DEFAULT_NEIGHBORHOOD_NAME,
      websiteUrl: 'https://lindenbikes.example.com',
      message:
        'We run a full-service neighborhood bike repair & kids trade-in shop. Would love to sponsor the spring tune-up slot and offer neighbors a free safety check.',
      status: 'pending',
    });
  }
}

async function runSeedIfEmptySupabase(): Promise<void> {
  const existingNeighborhoods = await supabaseRest<SbNeighborhoodRow[]>('neighborhoods', {
    query: { select: 'id,slug,name', limit: '1' },
  });
  if (existingNeighborhoods.length === 0) {
    await ensureNeighborhoodExistsInSupabase(DEFAULT_NEIGHBORHOOD_NAME);
  }

  const existingQuestions = await supabaseRest<SbQuestionRow[]>('questions', {
    query: { select: 'id,neighborhood', limit: '50' },
  });
  if (existingQuestions.length > 0) {
    const distinct = new Set(existingQuestions.map((q) => q.neighborhood));
    for (const nb of distinct) {
      await ensureNeighborhoodExistsInSupabase(nb);
    }
    return;
  }

  await ensureNeighborhoodExistsInSupabase('Fifth Settlement - New Cairo');
  await ensureNeighborhoodExistsInSupabase('Maadi Degla');

  const createdNeighbors = await supabaseRest<SbNeighborRow[]>('neighbors', {
    method: 'POST',
    query: { on_conflict: 'client_id' },
    prefer: 'resolution=merge-duplicates,return=representation',
    body: [
      {
        client_id: 'seed_neighbor_amira',
        name: 'Amira Mansour',
        neighborhood: DEFAULT_NEIGHBORHOOD_NAME,
        resident_years: 11,
        is_verified: true,
      },
      {
        client_id: 'seed_neighbor_claire',
        name: 'Claire Lindqvist',
        neighborhood: DEFAULT_NEIGHBORHOOD_NAME,
        resident_years: 14,
        is_verified: true,
      },
    ],
  });

  const amira = createdNeighbors.find((n) => n.client_id === 'seed_neighbor_amira') ?? createdNeighbors[0];
  const claire = createdNeighbors.find((n) => n.client_id === 'seed_neighbor_claire') ?? amira;
  if (!amira) return;

  const createdQs = await supabaseRest<SbQuestionRow[]>('questions', {
    method: 'POST',
    prefer: 'return=representation',
    body: [
      {
        neighbor_id: amira.id,
        title: 'Who is your go-to licensed electrician in First Settlement?',
        body: 'Looking for a neat, reliable electrician for a panel check and grounded outlets with upfront pricing.',
        category: 'home-trades',
        neighborhood: DEFAULT_NEIGHBORHOOD_NAME,
        is_pinned: true,
      },
    ],
  });

  if (createdQs[0] && claire) {
    await supabaseRest('answers', {
      method: 'POST',
      prefer: 'return=minimal',
      body: [
        {
          question_id: createdQs[0].id,
          neighbor_id: claire.id,
          body: 'Eng. Karim & Sons Electric handled our full ground-floor rewiring neatly and gave an itemized quote before starting.',
          helpful_count: 14,
        },
      ],
    });
  }

  const existingSponsors = await supabaseRest<SbSponsorRow[]>('sponsors', {
    query: { select: 'id', limit: '1' },
  });
  if (existingSponsors.length === 0) {
    await supabaseRest('sponsors', {
      method: 'POST',
      prefer: 'return=minimal',
      body: {
        business_name: 'Alder & Copper Plumbing Co.',
        category: 'home-trades',
        tagline: 'Same-day boiler, water heater & copper repipe specialists serving New Cairo.',
        description: 'Licensed master plumbers with upfront flat-rate quotes for local residents.',
        offer_text: 'Mention NeighborKnow for 15% off any seasonal checkup.',
        website_url: 'https://aldercopper.example.com',
        phone: '(555) 234-8890',
        neighborhood: DEFAULT_NEIGHBORHOOD_NAME,
        is_active: true,
      },
    });
  }
}

export async function ensureSeeded(): Promise<void> {
  if (!seedPromise) {
    const runner = useSupabaseRest() ? runSeedIfEmptySupabase : runSeedIfEmptyPostgres;
    seedPromise = runner().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  await seedPromise;
}

export async function getNeighborhoodsList(): Promise<{
  neighborhoods: NeighborhoodItem[];
  defaultNeighborhood: NeighborhoodItem;
}> {
  try {
    await ensureSeeded();

    if (useSupabaseRest()) {
      let rows = await supabaseRest<SbNeighborhoodRow[]>('neighborhoods', {
        query: { select: '*', order: 'is_default.desc,name.asc' },
      });
      if (rows.length === 0) {
        await ensureNeighborhoodExistsInSupabase(DEFAULT_NEIGHBORHOOD_NAME);
        rows = await supabaseRest<SbNeighborhoodRow[]>('neighborhoods', {
          query: { select: '*', order: 'is_default.desc,name.asc' },
        });
      }
      const list: NeighborhoodItem[] = rows.map((r) => ({
        id: r.id,
        slug: r.slug,
        name: r.name,
        city: r.city,
        isDefault: r.is_default,
        createdAt: new Date(r.created_at).toISOString(),
      }));
      const defaultNeighborhood =
        list.find((n) => n.isDefault) ??
        list[0] ?? {
          id: 0,
          slug: DEFAULT_NEIGHBORHOOD_SLUG,
          name: DEFAULT_NEIGHBORHOOD_NAME,
          city: 'New Cairo',
          isDefault: true,
          createdAt: new Date().toISOString(),
        };
      return { neighborhoods: list, defaultNeighborhood };
    }

    let rows = await db
      .select()
      .from(neighborhoods)
      .orderBy(desc(neighborhoods.isDefault), asc(neighborhoods.name));

    if (rows.length === 0) {
      await ensureNeighborhoodExistsInPostgres(DEFAULT_NEIGHBORHOOD_NAME);
      rows = await db
        .select()
        .from(neighborhoods)
        .orderBy(desc(neighborhoods.isDefault), asc(neighborhoods.name));
    }

    const list: NeighborhoodItem[] = rows.map((r) => ({
      id: r.id,
      slug: r.slug,
      name: r.name,
      city: r.city,
      isDefault: r.isDefault,
      createdAt: r.createdAt.toISOString(),
    }));
    const defaultNeighborhood =
      list.find((n) => n.isDefault) ??
      list[0] ?? {
        id: 0,
        slug: DEFAULT_NEIGHBORHOOD_SLUG,
        name: DEFAULT_NEIGHBORHOOD_NAME,
        city: 'New Cairo',
        isDefault: true,
        createdAt: new Date().toISOString(),
      };
    return { neighborhoods: list, defaultNeighborhood };
  } catch (error) {
    console.error('Failed to fetch neighborhoods:', error);
    throw new Error(DB_ERROR_MESSAGE, { cause: error });
  }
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
    const effectiveClientId = params.clientId?.trim() || `firebase_${params.uid}`;
    const displayName =
      params.displayName?.trim() || params.email.split('@')[0] || 'Neighbor';
    const nb = params.neighborhood?.trim() || DEFAULT_NEIGHBORHOOD_NAME;
    const years = params.residentYears ?? 1;

    if (useSupabaseRest()) {
      const userRows = await supabaseRest<SbUserRow[]>('users', {
        method: 'POST',
        query: { on_conflict: 'uid' },
        prefer: 'resolution=merge-duplicates,return=representation',
        body: {
          uid: params.uid,
          email: params.email,
          display_name: params.displayName ?? null,
          neighborhood: nb,
          resident_years: years,
        },
      });
      const user = userRows[0]!;
      const neighborRows = await supabaseRest<SbNeighborRow[]>('neighbors', {
        method: 'POST',
        query: { on_conflict: 'client_id' },
        prefer: 'resolution=merge-duplicates,return=representation',
        body: {
          client_id: effectiveClientId,
          user_uid: params.uid,
          name: displayName,
          neighborhood: nb,
          resident_years: years,
        },
      });
      const neighbor = neighborRows[0]!;
      return {
        user: {
          id: user.id,
          email: user.email,
          displayName: user.display_name,
          isVerified: user.is_verified,
        },
        neighbor: {
          id: neighbor.id,
          name: neighbor.name,
          neighborhood: neighbor.neighborhood,
          residentYears: neighbor.resident_years,
          isVerified: neighbor.is_verified,
        },
      };
    }

    const userRows = await db
      .insert(users)
      .values({
        uid: params.uid,
        email: params.email,
        displayName: params.displayName ?? null,
        neighborhood: nb,
        residentYears: years,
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

    const neighborRows = await db
      .insert(neighbors)
      .values({
        clientId: effectiveClientId,
        userUid: params.uid,
        name: displayName,
        neighborhood: params.neighborhood?.trim() || user.neighborhood || DEFAULT_NEIGHBORHOOD_NAME,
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
    const cleanNeighborhood = params.neighborhood.trim() || DEFAULT_NEIGHBORHOOD_NAME;

    if (useSupabaseRest()) {
      await ensureNeighborhoodExistsInSupabase(cleanNeighborhood);
      const existing = await supabaseRest<SbNeighborRow[]>('neighbors', {
        query: { select: '*', client_id: encodeFilterEq(params.clientId), limit: '1' },
      });
      if (existing[0]) {
        const updated = await supabaseRest<SbNeighborRow[]>('neighbors', {
          method: 'PATCH',
          query: { id: encodeFilterEq(existing[0].id) },
          prefer: 'return=representation',
          body: {
            name: params.name.trim(),
            neighborhood: cleanNeighborhood,
            resident_years: cleanYears,
            ...(params.userUid ? { user_uid: params.userUid } : {}),
          },
        });
        const row = updated[0] ?? existing[0];
        return {
          id: row.id,
          name: row.name,
          neighborhood: row.neighborhood,
          residentYears: row.resident_years,
          isVerified: row.is_verified,
        };
      }

      const inserted = await supabaseRest<SbNeighborRow[]>('neighbors', {
        method: 'POST',
        prefer: 'return=representation',
        body: {
          client_id: params.clientId,
          user_uid: params.userUid ?? null,
          name: params.name.trim(),
          neighborhood: cleanNeighborhood,
          resident_years: cleanYears,
          is_verified: false,
        },
      });
      const row = inserted[0]!;
      return {
        id: row.id,
        name: row.name,
        neighborhood: row.neighborhood,
        residentYears: row.resident_years,
        isVerified: row.is_verified,
      };
    }

    await ensureNeighborhoodExistsInPostgres(cleanNeighborhood);
    const rows = await db
      .insert(neighbors)
      .values({
        clientId: params.clientId,
        userUid: params.userUid ?? null,
        name: params.name.trim(),
        neighborhood: cleanNeighborhood,
        residentYears: cleanYears,
      })
      .onConflictDoUpdate({
        target: neighbors.clientId,
        // Intentionally never updates isVerified from public writes
        set: {
          name: params.name.trim(),
          neighborhood: cleanNeighborhood,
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
  neighborhoods: NeighborhoodItem[];
  defaultNeighborhood: NeighborhoodItem;
  stats: CommunityStats;
}> {
  try {
    await ensureSeeded();
    const { neighborhoods: neighborhoodList, defaultNeighborhood } = await getNeighborhoodsList();

    if (useSupabaseRest()) {
      const [allQuestions, allAnswers, allNeighbors, activeSponsors, clientVotes] =
        await Promise.all([
          supabaseRest<SbQuestionRow[]>('questions', {
            query: { select: '*', order: 'is_pinned.desc,created_at.desc' },
          }),
          supabaseRest<SbAnswerRow[]>('answers', {
            query: { select: '*', order: 'helpful_count.desc,created_at.asc' },
          }),
          supabaseRest<SbNeighborRow[]>('neighbors', { query: { select: '*' } }),
          supabaseRest<SbSponsorRow[]>('sponsors', {
            query: { select: '*', is_active: 'eq.true', order: 'created_at.desc' },
          }),
          clientId
            ? supabaseRest<SbHelpfulVoteRow[]>('helpful_votes', {
                query: { select: 'answer_id', client_id: encodeFilterEq(clientId) },
              })
            : Promise.resolve([]),
        ]);

      const neighborMap = new Map(allNeighbors.map((n) => [n.id, n]));
      const votedIds = new Set(clientVotes.map((v) => v.answer_id));
      const answersByQ = new Map<number, AnswerItem[]>();

      for (const ans of allAnswers) {
        const author = neighborMap.get(ans.neighbor_id);
        if (!author) continue;
        const list = answersByQ.get(ans.question_id) ?? [];
        list.push({
          id: ans.id,
          questionId: ans.question_id,
          body: ans.body,
          helpfulCount: ans.helpful_count,
          hasVotedHelpful: votedIds.has(ans.id),
          createdAt: new Date(ans.created_at).toISOString(),
          author: {
            id: author.id,
            name: author.name,
            neighborhood: author.neighborhood,
            residentYears: author.resident_years,
            isVerified: author.is_verified,
          },
        });
        answersByQ.set(ans.question_id, list);
      }

      const mappedQuestions: QuestionItem[] = [];
      for (const q of allQuestions) {
        const author = neighborMap.get(q.neighbor_id);
        if (!author) continue;
        mappedQuestions.push({
          id: q.id,
          title: q.title,
          body: q.body,
          category: q.category as CategoryKey,
          neighborhood: q.neighborhood,
          isPinned: q.is_pinned,
          createdAt: new Date(q.created_at).toISOString(),
          author: {
            id: author.id,
            name: author.name,
            neighborhood: author.neighborhood,
            residentYears: author.resident_years,
            isVerified: author.is_verified,
          },
          answers: answersByQ.get(q.id) ?? [],
        });
      }

      const mappedSponsors: SponsorItem[] = activeSponsors.map((s) => ({
        id: s.id,
        businessName: s.business_name,
        category: s.category as CategoryKey,
        tagline: s.tagline,
        description: s.description,
        offerText: s.offer_text,
        websiteUrl: sanitizeSafeUrl(s.website_url),
        phone: s.phone,
        neighborhood: s.neighborhood,
        isActive: s.is_active,
        createdAt: new Date(s.created_at).toISOString(),
      }));

      return {
        questions: mappedQuestions,
        sponsors: mappedSponsors,
        neighborhoods: neighborhoodList,
        defaultNeighborhood,
        stats: {
          totalQuestions: mappedQuestions.length,
          totalAnswers: allAnswers.length,
          verifiedNeighbors: allNeighbors.filter((n) => n.is_verified).length,
          activeSponsors: mappedSponsors.length,
        },
      };
    }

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
          ? db
              .select({ answerId: helpfulVotes.answerId })
              .from(helpfulVotes)
              .where(eq(helpfulVotes.clientId, clientId))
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
      neighborhoods: neighborhoodList,
      defaultNeighborhood,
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
    const cleanNeighborhood = params.neighborhood.trim() || DEFAULT_NEIGHBORHOOD_NAME;
    const neighbor = await upsertNeighborProfile({
      clientId: params.clientId,
      userUid: params.userUid,
      name: params.authorName,
      neighborhood: cleanNeighborhood,
      residentYears: params.residentYears,
    });

    if (useSupabaseRest()) {
      const rows = await supabaseRest<SbQuestionRow[]>('questions', {
        method: 'POST',
        prefer: 'return=representation',
        body: {
          neighbor_id: neighbor.id,
          title: params.title.trim(),
          body: params.body.trim(),
          category: params.category,
          neighborhood: cleanNeighborhood,
          is_pinned: false,
        },
      });
      const created = rows[0]!;
      return {
        id: created.id,
        title: created.title,
        body: created.body,
        category: created.category as CategoryKey,
        neighborhood: created.neighborhood,
        isPinned: created.is_pinned,
        createdAt: new Date(created.created_at).toISOString(),
        author: {
          id: neighbor.id,
          name: neighbor.name,
          neighborhood: neighbor.neighborhood,
          residentYears: neighbor.residentYears,
          isVerified: neighbor.isVerified,
        },
        answers: [],
      };
    }

    const rows = await db
      .insert(questions)
      .values({
        neighborId: neighbor.id,
        title: params.title.trim(),
        body: params.body.trim(),
        category: params.category,
        neighborhood: cleanNeighborhood,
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
    if (useSupabaseRest()) {
      const existingQ = await supabaseRest<SbQuestionRow[]>('questions', {
        query: { select: 'id', id: encodeFilterEq(params.questionId), limit: '1' },
      });
      if (existingQ.length === 0) return null;

      const neighbor = await upsertNeighborProfile({
        clientId: params.clientId,
        userUid: params.userUid,
        name: params.authorName,
        neighborhood: params.neighborhood,
        residentYears: params.residentYears,
      });

      const rows = await supabaseRest<SbAnswerRow[]>('answers', {
        method: 'POST',
        prefer: 'return=representation',
        body: {
          question_id: params.questionId,
          neighbor_id: neighbor.id,
          body: params.body.trim(),
          helpful_count: 0,
        },
      });
      const created = rows[0]!;
      return {
        id: created.id,
        questionId: created.question_id,
        body: created.body,
        helpfulCount: created.helpful_count,
        hasVotedHelpful: false,
        createdAt: new Date(created.created_at).toISOString(),
        author: {
          id: neighbor.id,
          name: neighbor.name,
          neighborhood: neighbor.neighborhood,
          residentYears: neighbor.residentYears,
          isVerified: neighbor.isVerified,
        },
      };
    }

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
    if (useSupabaseRest()) {
      const existingAnswer = await supabaseRest<SbAnswerRow[]>('answers', {
        query: { select: 'id,helpful_count', id: encodeFilterEq(params.answerId), limit: '1' },
      });
      if (existingAnswer.length === 0) return null;

      const existingVote = await supabaseRest<SbHelpfulVoteRow[]>('helpful_votes', {
        query: {
          select: 'id',
          answer_id: encodeFilterEq(params.answerId),
          client_id: encodeFilterEq(params.clientId),
          limit: '1',
        },
      });

      let hasVotedHelpful: boolean;
      let nextCount: number;
      if (existingVote[0]) {
        await supabaseRest('helpful_votes', {
          method: 'DELETE',
          query: { id: encodeFilterEq(existingVote[0].id) },
        });
        hasVotedHelpful = false;
        nextCount = Math.max(0, existingAnswer[0]!.helpful_count - 1);
      } else {
        await supabaseRest('helpful_votes', {
          method: 'POST',
          query: { on_conflict: 'answer_id,client_id' },
          prefer: 'resolution=ignore-duplicates,return=minimal',
          body: { answer_id: params.answerId, client_id: params.clientId },
        });
        hasVotedHelpful = true;
        nextCount = existingAnswer[0]!.helpful_count + 1;
      }

      const updated = await supabaseRest<SbAnswerRow[]>('answers', {
        method: 'PATCH',
        query: { id: encodeFilterEq(params.answerId) },
        prefer: 'return=representation',
        body: { helpful_count: nextCount },
      });

      return {
        answerId: params.answerId,
        helpfulCount: updated[0]?.helpful_count ?? nextCount,
        hasVotedHelpful,
      };
    }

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
    const cleanNeighborhood = params.neighborhood.trim() || DEFAULT_NEIGHBORHOOD_NAME;
    if (useSupabaseRest()) {
      const rows = await supabaseRest<SbInquiryRow[]>('sponsor_inquiries', {
        method: 'POST',
        prefer: 'return=representation',
        body: {
          business_name: params.businessName.trim(),
          contact_name: params.contactName.trim(),
          email: params.email.trim(),
          phone: params.phone?.trim() || null,
          category: params.category,
          neighborhood: cleanNeighborhood,
          website_url: sanitizeSafeUrl(params.websiteUrl),
          message: params.message.trim(),
          status: 'pending',
        },
      });
      const row = rows[0]!;
      return {
        id: row.id,
        businessName: row.business_name,
        contactName: row.contact_name,
        email: row.email,
        phone: row.phone,
        category: row.category as CategoryKey,
        neighborhood: row.neighborhood,
        websiteUrl: row.website_url,
        message: row.message,
        status: row.status as SponsorInquiryItem['status'],
        createdAt: new Date(row.created_at).toISOString(),
      };
    }

    const rows = await db
      .insert(sponsorInquiries)
      .values({
        businessName: params.businessName.trim(),
        contactName: params.contactName.trim(),
        email: params.email.trim(),
        phone: params.phone?.trim() || null,
        category: params.category,
        neighborhood: cleanNeighborhood,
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
    if (useSupabaseRest()) {
      const rows = await supabaseRest<SbAdminSettingRow[]>('admin_settings', {
        query: { select: 'value', key: 'eq.admin_passphrase_hash', limit: '1' },
      });
      return rows[0]?.value ?? null;
    }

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
    if (useSupabaseRest()) {
      const inserted = await supabaseRest<SbAdminSettingRow[]>('admin_settings', {
        method: 'POST',
        query: { on_conflict: 'key' },
        prefer: 'resolution=ignore-duplicates,return=representation',
        body: { key: 'admin_passphrase_hash', value: hash },
      });
      return inserted.length > 0;
    }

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
  neighborhoods: NeighborhoodItem[];
}> {
  try {
    await ensureSeeded();

    if (useSupabaseRest()) {
      const [feed, allNeighbors, allSponsors, allInquiries, allAnswers, allQuestions] =
        await Promise.all([
          getFeedData(),
          supabaseRest<SbNeighborRow[]>('neighbors', {
            query: { select: '*', order: 'is_verified.desc,resident_years.desc' },
          }),
          supabaseRest<SbSponsorRow[]>('sponsors', {
            query: { select: '*', order: 'is_active.desc,created_at.desc' },
          }),
          supabaseRest<SbInquiryRow[]>('sponsor_inquiries', {
            query: { select: '*', order: 'created_at.desc' },
          }),
          supabaseRest<SbAnswerRow[]>('answers', { query: { select: 'neighbor_id,helpful_count' } }),
          supabaseRest<SbQuestionRow[]>('questions', { query: { select: 'neighbor_id' } }),
        ]);

      const qCountByNeighbor = new Map<number, number>();
      for (const q of allQuestions) {
        qCountByNeighbor.set(q.neighbor_id, (qCountByNeighbor.get(q.neighbor_id) ?? 0) + 1);
      }
      const aCountByNeighbor = new Map<number, number>();
      const helpfulByNeighbor = new Map<number, number>();
      for (const a of allAnswers) {
        aCountByNeighbor.set(a.neighbor_id, (aCountByNeighbor.get(a.neighbor_id) ?? 0) + 1);
        helpfulByNeighbor.set(
          a.neighbor_id,
          (helpfulByNeighbor.get(a.neighbor_id) ?? 0) + a.helpful_count,
        );
      }

      return {
        questions: feed.questions,
        neighborhoods: feed.neighborhoods,
        neighbors: allNeighbors.map((n) => ({
          id: n.id,
          clientId: n.client_id,
          name: n.name,
          neighborhood: n.neighborhood,
          residentYears: n.resident_years,
          isVerified: n.is_verified,
          createdAt: new Date(n.created_at).toISOString(),
          questionCount: qCountByNeighbor.get(n.id) ?? 0,
          answerCount: aCountByNeighbor.get(n.id) ?? 0,
          helpfulTotal: helpfulByNeighbor.get(n.id) ?? 0,
        })),
        sponsors: allSponsors.map((s) => ({
          id: s.id,
          businessName: s.business_name,
          category: s.category as CategoryKey,
          tagline: s.tagline,
          description: s.description,
          offerText: s.offer_text,
          websiteUrl: sanitizeSafeUrl(s.website_url),
          phone: s.phone,
          neighborhood: s.neighborhood,
          isActive: s.is_active,
          createdAt: new Date(s.created_at).toISOString(),
        })),
        inquiries: allInquiries.map((inq) => ({
          id: inq.id,
          businessName: inq.business_name,
          contactName: inq.contact_name,
          email: inq.email,
          phone: inq.phone,
          category: inq.category as CategoryKey,
          neighborhood: inq.neighborhood,
          websiteUrl: sanitizeSafeUrl(inq.website_url),
          message: inq.message,
          status: inq.status as SponsorInquiryItem['status'],
          createdAt: new Date(inq.created_at).toISOString(),
        })),
      };
    }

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
      neighborhoods: feed.neighborhoods,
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
    if (useSupabaseRest()) {
      const rows = await supabaseRest<SbQuestionRow[]>('questions', {
        method: 'PATCH',
        query: { id: encodeFilterEq(id) },
        prefer: 'return=representation',
        body: { is_pinned: isPinned },
      });
      return rows[0] ? { id: rows[0].id, isPinned: rows[0].is_pinned } : null;
    }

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
    if (useSupabaseRest()) {
      const rows = await supabaseRest<SbQuestionRow[]>('questions', {
        method: 'DELETE',
        query: { id: encodeFilterEq(id) },
        prefer: 'return=representation',
      });
      return rows.length > 0;
    }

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
    if (useSupabaseRest()) {
      const rows = await supabaseRest<SbAnswerRow[]>('answers', {
        method: 'DELETE',
        query: { id: encodeFilterEq(id) },
        prefer: 'return=representation',
      });
      return rows.length > 0;
    }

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
    if (useSupabaseRest()) {
      const rows = await supabaseRest<SbNeighborRow[]>('neighbors', {
        method: 'PATCH',
        query: { id: encodeFilterEq(id) },
        prefer: 'return=representation',
        body: { is_verified: isVerified },
      });
      const row = rows[0];
      if (!row) return null;
      if (row.user_uid) {
        await supabaseRest('users', {
          method: 'PATCH',
          query: { uid: encodeFilterEq(row.user_uid) },
          body: { is_verified: isVerified },
        });
      }
      return { id: row.id, isVerified: row.is_verified };
    }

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
    const cleanNeighborhood = params.neighborhood.trim() || DEFAULT_NEIGHBORHOOD_NAME;
    if (useSupabaseRest()) {
      const rows = await supabaseRest<SbSponsorRow[]>('sponsors', {
        method: 'POST',
        prefer: 'return=representation',
        body: {
          business_name: params.businessName.trim(),
          category: params.category,
          tagline: params.tagline.trim(),
          description: params.description.trim(),
          offer_text: params.offerText?.trim() || null,
          website_url: sanitizeSafeUrl(params.websiteUrl),
          phone: params.phone?.trim() || null,
          neighborhood: cleanNeighborhood,
          is_active: params.isActive ?? true,
        },
      });
      const row = rows[0]!;
      return {
        id: row.id,
        businessName: row.business_name,
        category: row.category as CategoryKey,
        tagline: row.tagline,
        description: row.description,
        offerText: row.offer_text,
        websiteUrl: row.website_url,
        phone: row.phone,
        neighborhood: row.neighborhood,
        isActive: row.is_active,
        createdAt: new Date(row.created_at).toISOString(),
      };
    }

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
        neighborhood: cleanNeighborhood,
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
    if (useSupabaseRest()) {
      const rows = await supabaseRest<SbSponsorRow[]>('sponsors', {
        method: 'PATCH',
        query: { id: encodeFilterEq(id) },
        prefer: 'return=representation',
        body: { is_active: isActive },
      });
      return rows[0] ? { id: rows[0].id, isActive: rows[0].is_active } : null;
    }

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
    if (useSupabaseRest()) {
      const rows = await supabaseRest<SbSponsorRow[]>('sponsors', {
        method: 'DELETE',
        query: { id: encodeFilterEq(id) },
        prefer: 'return=representation',
      });
      return rows.length > 0;
    }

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
    if (useSupabaseRest()) {
      const rows = await supabaseRest<SbInquiryRow[]>('sponsor_inquiries', {
        method: 'PATCH',
        query: { id: encodeFilterEq(id) },
        prefer: 'return=representation',
        body: { status },
      });
      return rows[0] ? { id: rows[0].id, status: rows[0].status } : null;
    }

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
    if (useSupabaseRest()) {
      const rows = await supabaseRest<SbInquiryRow[]>('sponsor_inquiries', {
        query: { select: '*', id: encodeFilterEq(id), limit: '1' },
      });
      const inquiry = rows[0];
      if (!inquiry) return null;

      const tagline =
        inquiry.message.length > 110
          ? `${inquiry.message.slice(0, 107).trim()}...`
          : inquiry.message;

      const createdSponsor = await createSponsorRecord({
        businessName: inquiry.business_name,
        category: inquiry.category as CategoryKey,
        tagline,
        description: inquiry.message,
        websiteUrl: inquiry.website_url ?? undefined,
        phone: inquiry.phone ?? undefined,
        neighborhood: inquiry.neighborhood,
        isActive: true,
      });

      await setInquiryStatus(id, 'approved');
      return createdSponsor;
    }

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
