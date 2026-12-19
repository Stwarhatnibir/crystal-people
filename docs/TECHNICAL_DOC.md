# Crystal People (Lite) – Technical Document

**Author:** [Your name] · **Live:** [https://your-app.vercel.app] · **Code:** [https://github.com/you/crystal-people-lite]
**Demo login:** `manager` or `emp01`–`emp20`, password `crystal123`

## 1. What it is
An internal tool for monthly performance check-ins for a 20-person team. Managers score each employee 1–5 on Output Quality, Attendance and Teamwork and write a comment; employees see their history as a timeline. AI helps managers write fair, specific feedback and helps employees turn months of feedback into a plan.

## 2. Architecture
```
Browser (React client components)
   │  fetch + httpOnly session cookie
   ▼
Next.js 16 API routes on Vercel (server)
   ├─ auth: hardcoded users, HMAC-signed cookie, role checks
   ├─ reviews: validation → Supabase (service role key, server only)
   └─ ai: stats + rule checks in code → Gemini (Flash, JSON mode)
   ▼                                   ▼
Supabase Postgres (RLS on)           Gemini API (free tier)
```
- **Frontend:** Next.js 16 App Router, React 19, plain CSS. No UI library, so the client bundle stays small.
- **Backend:** Next.js route handlers. Every request is role-checked on the server (an employee can only read their own rows; only the manager can write).
- **Auth:** hardcoded directory (`lib/users.js`) as the brief allows, but sessions are still signed (HMAC-SHA256, 8 h expiry, httpOnly, SameSite=Lax) so the role cannot be faked from the browser.

## 3. Data model (Supabase)
Table `reviews`: one row per employee per month.

| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| employee_id, employee_name, manager_id | text | from hardcoded directory |
| review_month | date | always 1st of month (CHECK) |
| output_quality, attendance, teamwork | smallint | CHECK 1–5 |
| overall_score | numeric | generated column (average) |
| comment | text | min 10 chars (CHECK) |
| ai_assisted | boolean | manager accepted the AI draft |
| created_at, updated_at | timestamptz | |

`UNIQUE (employee_id, review_month)` enforces one review per month; saving again upserts. RLS is enabled with **no public policies**, so the public anon key has no access. Only the server, using the service role key, can read or write.

## 4. AI design
**Provider:** Google Gemini API free tier (key from Google AI Studio), default `gemini-3.5-flash`, called over REST with `responseMimeType: application/json`, temperature 0.3, 25 s timeout. If the model is retired (404) or rate-limited (429), it automatically tries `gemini-3.1-flash-lite`, then `gemini-2.5-flash`. The key stays on the server.

**Feature 1 – Feedback coach (manager, before submit).** Input: draft scores, draft comment, last month's scores, history stats and the two previous comments. Output: verdict, issues and a 60–110 word rewrite with `[placeholders]` wherever a real example is needed. The model is told never to invent incidents. Submit is blocked while placeholders remain.

**Feature 2 – Growth summary (employee, or manager for 1:1 prep).** Input: pre-computed stats and every comment in order. Output: headline, strengths and focus areas with evidence, 3 actions, and recurring themes.

**Reliability principles**
1. *Numbers in code, language in the model:* averages, deltas and trend are computed in `computeStats()`. The model only interprets them, which avoids arithmetic mistakes.
2. *Deterministic checks first:* `ruleChecks()` always runs (unexplained low scores, unmentioned ±2 changes, tone vs score mismatch, loaded words, missing next step). AI issues are merged on top, and a rule-detected high-severity issue can't be overridden by the model.
3. *Graceful degradation:* no key, timeout or bad JSON → rule-based output with `source: "rules"`. The UI labels which one was used.
4. *Human in the loop:* AI never writes to the database. The manager chooses whether to use the draft; `ai_assisted` records it.

## 5. Security and validation
Server-side validation of scores (integers 1–5), month format, comment length (10–2000) and employee IDs. DB CHECK constraints repeat these rules. Service key and AI key are server-only env vars. Known prototype limits: a shared demo password, no rate limiting on AI routes, and the employee list lives in code rather than a table.

## 6. Running and deploying
`npm install` → run `supabase/schema.sql` (+ `seed.sql`) → fill `.env.local` → `npm run dev`. Deploy: push to GitHub → import in Vercel → add env vars → deploy. Full steps are in README.md.
