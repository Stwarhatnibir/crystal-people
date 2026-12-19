# Crystal People (Lite)

A simple tool for monthly performance check-ins. Managers score their team and leave feedback; employees see their history in a timeline. Gemini AI helps managers write clearer feedback and helps employees see what to work on.

**Live demo:** [your-app.vercel.app](https://your-app.vercel.app)

| Role     | Username          | Password     |
| -------- | ----------------- | ------------ |
| Manager  | `manager`         | `crystal123` |
| Employee | `emp01` – `emp20` | `crystal123` |

## Features

- **Manager dashboard:** score each employee 1–5 on Output Quality, Attendance and Teamwork, add a comment and submit. One review per employee per month.
- **Employee dashboard:** a timeline of monthly scores and feedback, with month-to-month changes.
- **AI feedback coach:** before submitting, checks the comment against the scores and suggests a clearer version.
- **AI growth summary:** turns past reviews into strengths, focus areas and three actions for next month.
- Works without an AI key too: it falls back to simple built-in checks.

## Tech stack

Next.js 16 (React 19) · Supabase (Postgres) · Google Gemini API (free tier) · Vercel

## Getting started

**Requirements:** Node.js 22+, a free [Supabase](https://supabase.com) project, and a free [Gemini API key](https://aistudio.google.com/apikey).

1. **Install**

   ```bash
   npm install
   ```

2. **Set up the database:** in Supabase → SQL Editor, run `supabase/schema.sql`, then `supabase/seed.sql` (optional demo data).

3. **Add environment variables:** copy `.env.example` to `.env.local` and fill in:

   ```
   SUPABASE_URL=https://your-project.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
   GEMINI_API_KEY=your-gemini-key
   SESSION_SECRET=any-long-random-string
   ```

4. **Run**
   ```bash
   npm run dev
   ```
   Open http://localhost:3000.

## Deploy

Push to GitHub, import the repo in [Vercel](https://vercel.com), add the same environment variables, and deploy.

## Project structure

```
app/            pages (login, manager, employee) and API routes
components/     shared UI: timeline, score bars, AI panel
lib/            auth, Supabase client, AI logic, user list
supabase/       schema.sql and seed.sql
docs/           technical document and AI note
```

## Troubleshooting

- **`permission denied for table reviews`:** run the `grant` lines at the end of `supabase/schema.sql`.
- **AI panel says "rule checks":** the Gemini key is missing or invalid, or the free-tier limit was hit.
- **Logged out right away on Vercel:** set `SESSION_SECRET`.
