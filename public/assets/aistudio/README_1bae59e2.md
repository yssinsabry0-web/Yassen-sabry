# NeighborKnow

A local Q&A app: neighbors ask and answer real questions ("who should I
hire," "is this place good"), with categories, search, helpful-vote counts,
resident-tenure profiles, a Verified Neighbor badge (admin-approved), a
sponsored "Featured Local Business" slot, and an admin moderation panel.
Built with Next.js (App Router) and Supabase/Postgres. No external auth
library — admin access is a single shared passphrase, which is the right
amount of security for a solo-run, pre-revenue launch.

## 1. Create the database

1. Create a free project at [supabase.com](https://supabase.com) (or use
   [Neon](https://neon.tech) — the schema is plain Postgres and works on
   either; Neon doesn't have a built-in SQL editor, so run the file with
   `psql` or their console instead).
2. Open the SQL editor and run the contents of `schema.sql` in this repo.
3. Go to **Project Settings → API** and copy:
   - **Project URL** → `SUPABASE_URL`
   - **service_role key** (not the `anon` key — this app never sends the
     anon key to the browser) → `SUPABASE_SERVICE_ROLE_KEY`

## 2. Configure environment variables

Copy `.env.example` to `.env.local` and fill in:

```
SUPABASE_URL=...
SUPABASE_SERVICE_ROLE_KEY=...
ADMIN_PASSWORD=choose-a-strong-passphrase
ADMIN_SECRET=$(openssl rand -hex 32)
```

`ADMIN_PASSWORD` is what you type at `/admin/login`. `ADMIN_SECRET` signs the
admin session cookie — generate it once with `openssl rand -hex 32` (or any
long random string) and never reuse it elsewhere.

## 3. Run locally

```
npm install
npm run dev
```

Visit `http://localhost:3000`. Admin dashboard is at `/admin` (redirects to
`/admin/login` until you authenticate).

## 4. Deploy to Vercel

1. Push this folder to a GitHub repo.
2. Import it at [vercel.com/new](https://vercel.com/new).
3. In the project's **Settings → Environment Variables**, add the same four
   variables from `.env.local`. Mark `SUPABASE_SERVICE_ROLE_KEY`,
   `ADMIN_PASSWORD` and `ADMIN_SECRET` as **sensitive** (Vercel still injects
   them server-side; this just hides the values in the dashboard UI).
4. Deploy. No other configuration is needed — the API routes run as Vercel
   serverless functions automatically.

## How admin auth actually works

There's no user database for admins — just one passphrase, checked in
`/api/admin/login` against `ADMIN_PASSWORD`, which on success sets an
`httpOnly`, signed cookie (`lib/adminAuth.js`). Every admin-only API route
re-checks that cookie itself (`requireAdmin(request)`); `middleware.js`
additionally redirects browser visits to `/admin` toward `/admin/login` if
the cookie is missing or expired. Changing the passphrase is just an env var
change and redeploy — no database migration needed.

This is intentionally the simplest thing that's actually secure for a single
admin. If you later want multiple admins with different permissions, swap
this for a real auth provider (e.g. [Clerk](https://clerk.com),
[Auth.js](https://authjs.dev), or Supabase Auth itself) — the `requireAdmin`
check is the one place that would need to change.

## Arabic / RTL

Click **AR** in the header (or **EN** to switch back) — this flips
`<html dir>` between `ltr` and `rtl` and swaps the UI strings in
`lib/i18n.js`. The choice is remembered per-browser via `localStorage`.
Only the app's own UI chrome is translated; questions and answers stay in
whatever language the person typed them, same as before.

## What's still deliberately simple (v1 → v2 roadmap)

- **No visitor accounts.** "Who posted this" is a random id stored in
  `localStorage` (`lib/clientId.js`), not a login. Fine for an honesty-pledge
  model; add real accounts if you want cross-device identity or to stop
  someone from clearing cookies to post under a new name.
- **Helpful votes aren't rate-limited.** Someone could click repeatedly.
  Add a per-browser-id check in `/api/answers/[id]/helpful/route.js` once
  this is worth gaming.
- **No payment flow for sponsors.** The "Advertise" page collects a request
  for you to follow up and invoice by hand — deliberate, so you sell your
  first sponsorships manually before building self-serve billing (e.g. with
  Stripe Checkout).
- **i18n covers the UI chrome, not a full translation pipeline.** Fine for
  two languages by hand; move to a library like `next-intl` if you add more.

## Project structure

```
app/
  layout.js            root layout, loads global CSS + locale provider
  page.js              the main feed (client component)
  promote/page.js      "advertise your business" page + request form
  admin/page.js         admin dashboard (protected by middleware.js)
  admin/login/page.js   passphrase entry
  api/                  all server routes (Supabase reads/writes live only here)
components/            Header, PostCard, NewPostForm, SponsorSlot, LocaleProvider
lib/                   supabaseAdmin client, admin cookie auth, i18n strings, client id helper
schema.sql             run once in Supabase/Postgres
.env.example           copy to .env.local and fill in
```
