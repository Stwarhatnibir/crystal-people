# Crystal People (Lite)

A small internal tool for Crystal Group to run **monthly performance check-ins** for a team of 20.

- **Manager** scores each team member 1–5 on *Output Quality*, *Attendance* and *Teamwork*, writes a comment and submits the review.
- **Employee** sees their score history and manager feedback as a timeline.
- **Supabase** stores one row per employee per month (scores, comment, employee, timestamps).
- **AI (Google Gemini, free tier)** acts as a *feedback coach* for the manager and a *growth summary* for the employee.

**Stack:** Next.js 16 (React 19, App Router) · Supabase (Postgres) · Google Gemini API (Flash models, free tier) · Vercel hosting.

---

## Contents

1. [Features](#1-features)
2. [Project structure](#2-project-structure)
3. [Local setup](#3-local-setup)
4. [Hosting on Vercel](#4-hosting-on-vercel)
5. [Submission instructions](#5-submission-instructions)
6. [Demo accounts](#6-demo-accounts)
7. [API reference](#7-api-reference)
8. [Troubleshooting](#8-troubleshooting)

---

## 1. Features

| Area | What it does |
|---|---|
| Login | Hardcoded users (1 manager + 20 employees), shared demo password. Session is an HMAC-signed, httpOnly cookie. |
| Manager dashboard | Team list with "Done/Due" status for the selected month, team stats, 1–5 score pickers with descriptors, comment box, submit/update. One review per employee per month (editing re-saves the same row). |
| **AI feedback coach** | Before submitting, the manager clicks *Check with AI feedback coach*. It flags low scores the comment doesn't explain, big month-on-month changes that aren't mentioned, comments whose tone contradicts the scores, personal/loaded language ("lazy", "attitude"), and missing next steps. It then proposes a rewrite with `[placeholders]` where real examples are needed. Submit is blocked until placeholders are replaced. |
| Employee dashboard | Latest score, average, trend sparkline and a timeline of every month: three score bars, overall score, change vs previous month and the manager's comment. |
| **AI growth summary** | Reads all of an employee's scores and comments, finds recurring themes and returns strengths, focus areas and 3 concrete actions for next month. Managers can run the same summary to prep for a 1:1. |
| Graceful fallback | If no AI key is set or the AI call fails, both features fall back to deterministic rule-based output, so the app never breaks. |

## 2. Project structure

```
crystal-people/
├── app/
│   ├── page.js                     # Login
│   ├── manager/page.js             # Manager dashboard
│   ├── employee/page.js            # Employee dashboard (timeline)
│   ├── layout.js, globals.css
│   └── api/
│       ├── auth/login|logout|me    # Session cookie handling
│       ├── reviews/route.js        # GET (role-scoped) / POST (manager upsert)
│       └── ai/
│           ├── review-assist/      # Manager feedback coach
│           └── growth-summary/     # Employee growth summary
├── components/shared.js            # Timeline, score bars, sparkline, growth panel, API helper
├── lib/
│   ├── users.js                    # Hardcoded manager + 20 employees
│   ├── session.js                  # Signed cookie session + credential check
│   ├── supabase.js                 # Server-only Supabase client
│   ├── ai.js                       # Stats, rule checks, Gemini calls, fallbacks
│   └── api.js                      # Route helpers / validation
├── supabase/
│   ├── schema.sql                  # Table, constraints, RLS
│   └── seed.sql                    # Optional: 4 months of demo reviews
├── docs/
│   ├── TECHNICAL_DOC.md            # One-page technical document (for submission)
│   └── AI_NOTE.md                  # Short note on the AI approach (for submission)
└── .env.example
```

## 3. Local setup

### Prerequisites
- Node.js **22 LTS or newer** and npm (the current Supabase client requires Node 22+). Check with `node -v`; download from https://nodejs.org
- A free **Supabase** account – https://supabase.com
- A free **Gemini API key** from Google AI Studio – https://aistudio.google.com/apikey (optional: the app runs without it using rule-based fallbacks)

### Step 1 – Install
```bash
cd crystal-people
npm install
```

### Step 2 – Create the Supabase database
1. In Supabase, click **New project** (any name, e.g. `crystal-people`; pick a region near you, e.g. Mumbai). Wait for it to finish provisioning.
2. Open **SQL Editor → New query**, paste the contents of `supabase/schema.sql` and click **Run**.
3. *(Recommended for the demo)* New query → paste `supabase/seed.sql` → **Run**. This adds 4 past months of reviews for all 20 employees, leaving the current month for you to review live.
4. Go to **Project Settings → API** and copy:
   - **Project URL** → `SUPABASE_URL`
   - **service_role** secret key → `SUPABASE_SERVICE_ROLE_KEY`

> The service role key bypasses RLS, so it is only used on the server (API routes). It is never sent to the browser. The table has RLS enabled with no public policies, so the public anon key cannot read or write reviews.

### Step 3 – Get a free AI key
1. Go to https://aistudio.google.com/apikey and sign in with a Google account.
2. Click **Create API key** (create it in a new or existing Google Cloud project; no billing needed for the free tier).
3. Copy it into `GEMINI_API_KEY`.
4. The default model is `gemini-3.5-flash`. If Google retires it or you hit its free-tier rate limit, the app automatically tries `gemini-3.1-flash-lite` and then `gemini-2.5-flash`. To pick a different model, set `GEMINI_MODEL` to any free-tier model ID from https://ai.google.dev/gemini-api/docs/models (copy the exact ID).

> Free-tier note: Google may use free-tier prompts to improve its products. The prompts here contain demo names, scores and comments; don't send real employee data on the free tier.

### Step 4 – Environment variables
```bash
cp .env.example .env.local
```
Fill in:

| Variable | Required | Description |
|---|---|---|
| `SUPABASE_URL` | yes | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | yes | Supabase service role key (server only) |
| `GEMINI_API_KEY` | no | Google AI Studio API key. Without it, AI features use rule-based fallback |
| `GEMINI_MODEL` | no | Defaults to `gemini-3.5-flash` (falls back automatically if unavailable) |
| `SESSION_SECRET` | yes in production | Long random string used to sign session cookies |
| `DEMO_PASSWORD` | no | Shared login password, defaults to `crystal123` |

Generate a session secret:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Step 5 – Run
```bash
npm run dev
```
Open http://localhost:3000 and sign in (see [Demo accounts](#6-demo-accounts)).

Production build check:
```bash
npm run build && npm start
```

## 4. Hosting on Vercel

### 4.1 Push to GitHub
```bash
cd crystal-people
git init
git add .
git commit -m "Crystal People (Lite) - initial version"
git branch -M main
# create an empty repo on github.com first (no README), then:
git remote add origin https://github.com/<your-username>/crystal-people-lite.git
git push -u origin main
```
`.env.local` is in `.gitignore`, so your keys are not pushed. Double-check with `git status` before committing.

### 4.2 Deploy
1. Go to https://vercel.com → sign in with GitHub → **Add New… → Project**.
2. Import the `crystal-people-lite` repository. Framework preset: **Next.js** (auto-detected). Leave build settings as default.
3. Open **Environment Variables** and add `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `SESSION_SECRET` (and `DEMO_PASSWORD` if you changed it).
4. Under **Project Settings → Build and Deployment → Node.js Version**, make sure it is **22.x or newer** (usually the default).
5. Click **Deploy**. After ~1 minute you get a URL like `https://crystal-people-lite.vercel.app`.
6. If you add or change env vars later: **Deployments → … → Redeploy**.

### 4.3 Verify the live site
- [ ] Sign in as `manager` → team list loads with "Last x.x" scores (seed data present).
- [ ] Score an employee, type a weak comment ("Good month"), click **Check with AI feedback coach** → issues + suggested rewrite appear and the panel says *AI + rule checks*.
- [ ] Use the draft, replace the `[placeholders]`, **Submit review** → employee shows **Done**.
- [ ] Check the new row in Supabase → **Table Editor → reviews**.
- [ ] Sign out, sign in as that employee (e.g. `emp01`) → the new month is at the top of the timeline → **Generate my growth summary** works.

*Alternative hosts:* Netlify or Render also work (`npm run build`, `npm start`, same env vars). Vercel is the simplest for Next.js.

## 5. Submission instructions

The brief asks for four things, submitted through the Google Form:
**https://forms.gle/mYN9d4K9tCtUhWFh6**

| Item | Where to get it |
|---|---|
| Hosted tool link | Your Vercel URL from step 4.2 |
| GitHub link | `https://github.com/<your-username>/crystal-people-lite` – make sure the repo is **public** (or give reviewers access) |
| One-page technical document | `docs/TECHNICAL_DOC.md`. Paste it into a Google Doc (or export to PDF), set sharing to **Anyone with the link → Viewer**, and submit the link. Also linked from the repo. |
| Short note (why AI this way, what to improve) | `docs/AI_NOTE.md`. Paste the text into the form field (or share as a Doc link). |

**Before you submit**
1. Replace the placeholders in `docs/TECHNICAL_DOC.md` (your name, live URL, GitHub URL).
2. Add the live URL to the top of this README.
3. Run the checklist in 4.3 on the live site in an incognito window.
4. Put the demo credentials in the form so reviewers can log in: `manager` / `emp01`, password `crystal123`.
5. Optional but useful: record a 60–90 second Loom of the manager → AI coach → employee flow and add the link to the README.

## 6. Demo accounts

All accounts use the password **`crystal123`** (or your `DEMO_PASSWORD`).

| Role | Username | Name |
|---|---|---|
| Manager | `manager` | Ananya Rao |
| Employees | `emp01` … `emp20` | e.g. `emp01` Rahul Sharma, `emp03` Arjun Mehta, `emp05` Vikram Singh |

The full list is in `lib/users.js`.

## 7. API reference

All routes require the session cookie except login.

| Method & path | Role | Body / query | Returns |
|---|---|---|---|
| `POST /api/auth/login` | – | `{ username, password }` | `{ user }` + cookie |
| `POST /api/auth/logout` | any | – | clears cookie |
| `GET /api/auth/me` | any | – | `{ user, aiEnabled }` |
| `GET /api/reviews` | manager: all (optional `?employeeId=`) · employee: own only | – | `{ reviews }` newest first |
| `POST /api/reviews` | manager | `{ employeeId, month: "YYYY-MM", output_quality, attendance, teamwork, comment, ai_assisted }` | `{ review }` (upsert on employee+month) |
| `POST /api/ai/review-assist` | manager | `{ employeeId, month, output_quality, attendance, teamwork, comment }` | `{ source, verdict, summary, issues[], suggested_comment }` |
| `POST /api/ai/growth-summary` | employee (self) · manager (`employeeId`) | `{ employeeId? }` | `{ source, trend, headline, strengths[], focus_areas[], actions[], feedback_themes[], stats }` |

## 8. Troubleshooting

| Symptom | Fix |
|---|---|
| "Supabase is not configured" | `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` missing. Locally: check `.env.local` and restart `npm run dev`. Vercel: add vars and redeploy. |
| `relation "public.reviews" does not exist` | Run `supabase/schema.sql` in the SQL Editor. |
| `permission denied for table reviews` (code 42501) | Newer Supabase projects don't auto-grant table access. Run the `grant ...` lines at the end of `supabase/schema.sql` (or the whole file again – it is safe to re-run). |
| `EBADENGINE` warnings / "Node.js 20 and below are deprecated" | Upgrade to Node 22 LTS, then delete `node_modules` and run `npm install` again. On Vercel: Project Settings → Build and Deployment → Node.js Version → 22.x or newer. |
| "Invalid API key" from Supabase | You copied the anon key instead of the **service_role** key, or there is a trailing space. |
| AI panel says *rule checks* / "AI unavailable" | `GEMINI_API_KEY` missing or invalid, free-tier rate limit hit on all models, or model names retired – set `GEMINI_MODEL` to a current free-tier model. Check Vercel → Logs for `[ai]` / `[reviewAssist]` messages. |
| Logged out immediately on Vercel | `SESSION_SECRET` not set in production. |
| Gemini returns 400 "User location is not supported" or free tier unavailable | Free-tier availability varies by region (e.g. restrictions in the EU/UK). Vercel functions run in the US by default, which is supported. |
| Supabase project paused | Free projects pause after ~1 week of inactivity. Open the Supabase dashboard and click **Restore** before reviewers test. |
