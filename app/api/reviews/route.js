import { db, REVIEW_COLUMNS } from '@/lib/supabase';
import { findUserById } from '@/lib/users';
import { json, fail, requireUser, normaliseMonth, validScore } from '@/lib/api';

export const dynamic = 'force-dynamic';

// GET /api/reviews            manager: all reviews; employee: own reviews only
// GET /api/reviews?employeeId manager only: one employee
export async function GET(req) {
  const [user, err] = await requireUser();
  if (err) return err;
  try {
    let q = db().from('reviews').select(REVIEW_COLUMNS).order('review_month', { ascending: false });
    if (user.role === 'employee') {
      q = q.eq('employee_id', user.id);
    } else {
      const employeeId = new URL(req.url).searchParams.get('employeeId');
      if (employeeId) q = q.eq('employee_id', employeeId);
    }
    const { data, error } = await q;
    if (error) throw error;
    return json({ reviews: data });
  } catch (e) {
    console.error(e);
    return fail(e.message || 'Database error', 500);
  }
}

// POST /api/reviews  (manager only) - create or update the review for employee+month
export async function POST(req) {
  const [user, err] = await requireUser('manager');
  if (err) return err;
  const body = await req.json().catch(() => ({}));

  const employee = findUserById(body.employeeId);
  if (!employee || employee.role !== 'employee') return fail('Unknown employee');
  const month = normaliseMonth(body.month);
  if (!month) return fail('Month must be YYYY-MM');
  const scores = {
    output_quality: Number(body.output_quality),
    attendance: Number(body.attendance),
    teamwork: Number(body.teamwork),
  };
  if (!Object.values(scores).every(validScore)) return fail('Each score must be a whole number from 1 to 5');
  const comment = String(body.comment || '').trim();
  if (comment.length < 10) return fail('Comment must be at least 10 characters');
  if (comment.length > 2000) return fail('Comment must be under 2000 characters');

  try {
    const { data, error } = await db()
      .from('reviews')
      .upsert(
        {
          employee_id: employee.id,
          employee_name: employee.name,
          manager_id: user.id,
          review_month: month,
          ...scores,
          comment,
          ai_assisted: Boolean(body.ai_assisted),
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'employee_id,review_month' }
      )
      .select(REVIEW_COLUMNS)
      .single();
    if (error) throw error;
    return json({ review: data }, 201);
  } catch (e) {
    console.error(e);
    return fail(e.message || 'Database error', 500);
  }
}
