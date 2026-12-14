-- NeighborKnow PostgreSQL Schema (Supabase / Neon / Cloud SQL compatible)
-- Run once in Supabase SQL Editor or via Drizzle Kit push.
-- RLS is enabled with zero public policies so tables are strictly server-only.

CREATE TABLE IF NOT EXISTS public.neighborhoods (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL UNIQUE,
  city TEXT NOT NULL DEFAULT 'New Cairo',
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.users (
  id SERIAL PRIMARY KEY,
  uid TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL,
  display_name TEXT,
  neighborhood TEXT,
  resident_years INTEGER NOT NULL DEFAULT 1,
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.neighbors (
  id SERIAL PRIMARY KEY,
  client_id TEXT NOT NULL UNIQUE,
  user_uid TEXT,
  name TEXT NOT NULL,
  neighborhood TEXT NOT NULL DEFAULT 'First Settlement - New Cairo',
  resident_years INTEGER NOT NULL DEFAULT 1,
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.questions (
  id SERIAL PRIMARY KEY,
  neighbor_id INTEGER NOT NULL REFERENCES public.neighbors(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  category TEXT NOT NULL,
  neighborhood TEXT NOT NULL,
  is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.answers (
  id SERIAL PRIMARY KEY,
  question_id INTEGER NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  neighbor_id INTEGER NOT NULL REFERENCES public.neighbors(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  helpful_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.helpful_votes (
  id SERIAL PRIMARY KEY,
  answer_id INTEGER NOT NULL REFERENCES public.answers(id) ON DELETE CASCADE,
  client_id TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS helpful_votes_answer_client_idx
  ON public.helpful_votes (answer_id, client_id);

CREATE TABLE IF NOT EXISTS public.sponsors (
  id SERIAL PRIMARY KEY,
  business_name TEXT NOT NULL,
  category TEXT NOT NULL,
  tagline TEXT NOT NULL,
  description TEXT NOT NULL,
  offer_text TEXT,
  website_url TEXT,
  phone TEXT,
  neighborhood TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.sponsor_inquiries (
  id SERIAL PRIMARY KEY,
  business_name TEXT NOT NULL,
  contact_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  category TEXT NOT NULL,
  neighborhood TEXT NOT NULL,
  website_url TEXT,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.admin_settings (
  id SERIAL PRIMARY KEY,
  key TEXT NOT NULL UNIQUE,
  value TEXT NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Enable Row Level Security with zero public policies (server-side access only)
ALTER TABLE public.neighborhoods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.neighbors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.helpful_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sponsors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sponsor_inquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_settings ENABLE ROW LEVEL SECURITY;

-- Seed default neighborhood so the app always has a valid starting neighborhood
INSERT INTO public.neighborhoods (slug, name, city, is_default)
VALUES ('first-settlement-new-cairo', 'First Settlement - New Cairo', 'New Cairo', TRUE)
ON CONFLICT (slug) DO NOTHING;
