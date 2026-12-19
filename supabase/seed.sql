-- Optional demo data: 4 past months of reviews for all 20 employees.
-- Months are relative to today, so the current month is always left for you to review.
-- Safe to re-run (upserts on employee + month).

with emps(n, name) as (
  values
  (1,'Rahul Sharma'),(2,'Priya Nair'),(3,'Arjun Mehta'),(4,'Sneha Kulkarni'),(5,'Vikram Singh'),
  (6,'Kavya Iyer'),(7,'Rohan Das'),(8,'Meera Joshi'),(9,'Aditya Verma'),(10,'Pooja Reddy'),
  (11,'Karan Malhotra'),(12,'Neha Gupta'),(13,'Siddharth Rao'),(14,'Ishita Banerjee'),(15,'Manish Yadav'),
  (16,'Divya Menon'),(17,'Amit Chauhan'),(18,'Ritika Saxena'),(19,'Nikhil Pillai'),(20,'Ananya Bose')
),
months(k) as (select generate_series(1, 4)),          -- k = months ago (4 = oldest)
base as (
  select e.n, e.name, m.k,
         (date_trunc('month', now()) - make_interval(months => m.k))::date as review_month,
         -- deterministic but varied scores; some employees improve, some decline
         least(5, greatest(1, 2 + ((e.n * 7 + m.k * 3) % 3) + case when e.n % 3 = 0 then (4 - m.k) / 2 when e.n % 4 = 0 then (m.k - 1) / 2 - 1 else 0 end)) as oq,
         least(5, greatest(1, 3 + ((e.n * 5 + m.k) % 3) - case when e.n % 5 = 0 and m.k <= 2 then 2 else 0 end)) as att,
         least(5, greatest(1, 2 + ((e.n * 3 + m.k * 2) % 4))) as tw
  from emps e cross join months m
)
insert into public.reviews (employee_id, employee_name, manager_id, review_month, output_quality, attendance, teamwork, comment, ai_assisted, created_at, updated_at)
select
  'emp-' || lpad(n::text, 2, '0'), name, 'mgr-01', review_month, oq, att, tw,
  split_part(name, ' ', 1) || ', ' ||
  case when oq >= 4 then 'your output quality was strong this month - temperature logs and dispatch paperwork came in complete and on time. '
       when oq = 3 then 'output quality met expectations; a couple of reports needed small corrections before sign-off. '
       else 'output quality needs attention - several inventory entries had errors that had to be reworked by the team. ' end ||
  case when att >= 4 then 'Attendance and punctuality were reliable across all shifts. '
       when att = 3 then 'Attendance was fine, with one or two late starts on early shifts. '
       else 'Attendance was a concern: multiple late arrivals and one unplanned leave affected shift handovers. ' end ||
  case when tw >= 4 then 'You helped colleagues during the peak loading days, which the team noticed. '
       when tw = 3 then 'Teamwork was steady; try to share updates in the shift group more proactively. '
       else 'Collaboration with the loading team was limited; please communicate blockers earlier. ' end ||
  'Next month, focus on ' ||
  case when least(oq, att, tw) = oq then 'double-checking entries before submitting.'
       when least(oq, att, tw) = att then 'arriving 10 minutes before each shift.'
       else 'joining the daily huddle and flagging issues early.' end,
  false,
  review_month + interval '27 days', review_month + interval '27 days'
from base
on conflict (employee_id, review_month) do update set
  output_quality = excluded.output_quality, attendance = excluded.attendance, teamwork = excluded.teamwork,
  comment = excluded.comment, updated_at = excluded.updated_at;
