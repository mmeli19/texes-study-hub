# TExES Study Hub

Study app for the TExES Mathematics 4-8 (115) and PPR EC-12 (160) exams, with accounts and cloud-saved progress.

- Flashcards with spaced repetition, by exam domain
- 20-question section quizzes, freshly randomized each time
- A dated roadmap (start Dec 28, ready by May 30) that checks itself off from your progress
- Random timed practice exams (100 / 50 / 25 questions) at the real domain weights
- Weak-spot tracking and a drill for the questions you miss
- Progress dashboard for each exam
- Email/password and Google sign-in; progress syncs across devices

Cards and questions are original study material written from the public NES frameworks. They are not official TExES items.

Stack: React + TypeScript (Vite), Supabase (auth + Postgres), Vercel (hosting).

## Setup

### 1. Supabase (free)
1. Create a project at https://supabase.com.
2. SQL Editor: paste and run `supabase/schema.sql`. (If you already ran an older version, run the commented `alter table` lines at the bottom of that file once.) This creates the `progress` table and row-level security so each user can only read and write their own rows.
3. Project Settings, API: copy the **Project URL** and the **anon public** key.
4. Authentication, Providers: Email is on by default. For Google, create an OAuth client in Google Cloud (type: Web application), add Supabase's callback URL shown on the Google provider page as an authorized redirect URI, then paste the client ID and secret into Supabase.
5. Authentication, URL Configuration: set **Site URL** to your Vercel address and add it (and `http://localhost:5173`) under Redirect URLs.

### 2. Vercel (free)
1. Import this GitHub repo at https://vercel.com/new (framework preset: Vite).
2. Add environment variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
3. Deploy. `vercel.json` already routes all paths to the app.

### Local development
```
npm install
cp .env.example .env   # fill in the two values
npm run dev
```
With no `.env` the app runs in local mode: no login, progress saved in this browser only.

## Notes
- The anon key is meant to be public. Security comes from the row-level-security policies in `supabase/schema.sql`. Never put the `service_role` key in this project.
- Not rebuilt yet from the earlier prototype: the Practice-skills lessons, the Calculator lab and the on-screen calculator/formulas panel for the Math exam.

## Security notes
- The browser only ever holds the public anon key. Every table row is protected by row-level security (a user can only touch their own rows), anonymous access to the table is revoked, and each saved blob is capped at 1 MB.
- Account deletion runs through a `security definer` function that can only delete the signed-in user (tested, including that anonymous callers are refused).
- `vercel.json` sends a Content-Security-Policy (scripts only from this site, network calls only to this site and the Supabase project), plus HSTS, no-framing, no-sniffing, and a strict referrer policy. If you change the Supabase project URL, update `connect-src` there.
- `npm audit` reports 0 known vulnerabilities as of Dec 22, 2026. Run it again before big changes.
- Never put the Supabase `service_role` key or any secret in this repo or in Vercel env vars that start with `VITE_`.
