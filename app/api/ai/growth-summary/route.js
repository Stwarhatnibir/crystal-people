import { findUserById } from '@/lib/users';
import { getEmployeeHistory } from '@/lib/supabase';
import { growthSummary } from '@/lib/ai';
import { json, fail, requireUser } from '@/lib/api';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

// Employees get their own summary; the manager may request any employee's.
export async function POST(req) {
  const [user, err] = await requireUser();
  if (err) return err;
  const body = await req.json().catch(() => ({}));
  const targetId = user.role === 'manager' ? body.employeeId : user.id;
  const employee = findUserById(targetId);
  if (!employee || employee.role !== 'employee') return fail('Unknown employee');

  try {
    const history = await getEmployeeHistory(employee.id);
    return json(await growthSummary({ employee, history }));
  } catch (e) {
    console.error(e);
    return fail(e.message || 'Could not build summary', 500);
  }
}
