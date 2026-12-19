-- Crystal People (Lite) - database schema
-- Run in Supabase: Dashboard -> SQL Editor -> New query -> paste -> Run.

create extension if not exists "pgcrypto";

create table if not exists public.reviews (
  id             uuid primary key default gen_random_uuid(),
  employee_id    text        not null,             -- e.g. 'emp-01' (hardcoded directory in lib/users.js)
  employee_name  text        not null,             -- denormalised for easy reading in the Supabase table view
  manager_id     text        not null,
  review_month   date        not null check (extract(day from review_month) = 1),
  output_quality smallint    not null check (output_quality between 1 and 5),
  attendance     smallint    not null check (attendance between 1 and 5),
  teamwork       smallint    not null check (teamwork between 1 and 5),
  overall_score  numeric(3,2) generated always as ((output_quality + attendance + teamwork) / 3.0) stored,
  comment        text        not null check (char_length(trim(comment)) >= 10),
  ai_assisted    boolean     not null default false,  -- true if the manager accepted the AI coach's draft
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint one_review_per_employee_per_month unique (employee_id, review_month)
);

create index if not exists reviews_employee_month_idx on public.reviews (employee_id, review_month desc);
create index if not exists reviews_month_idx on public.reviews (review_month);

-- Lock the table down: RLS on, no public policies.
-- The browser never talks to Supabase directly; the Next.js API routes use the
-- service role key on the server and enforce manager/employee rules there.
alter table public.reviews enable row level security;

-- Newer Supabase projects do not auto-grant table privileges to the API roles.
-- The server uses the service_role key, so it needs explicit access.
-- anon/authenticated get nothing: the browser never touches this table.
grant usage on schema public to service_role;
grant select, insert, update, delete on table public.reviews to service_role;
revoke all on table public.reviews from anon, authenticated;
