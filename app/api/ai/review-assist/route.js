import { findUserById } from '@/lib/users';
import { getEmployeeHistory } from '@/lib/supabase';
import { reviewAssist } from '@/lib/ai';
import { json, fail, requireUser, normaliseMonth, validScore } from '@/lib/api';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export async function POST(req) {
  const [, err] = await requireUser('manager');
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
  if (!Object.values(scores).every(validScore)) return fail('Set all three scores before running the check');

  try {
    const history = await getEmployeeHistory(employee.id);
    const result = await reviewAssist({ employee, month, scores, comment: String(body.comment || ''), history });
    return json(result);
  } catch (e) {
    console.error(e);
    return fail(e.message || 'Could not run feedback check', 500);
  }
}
