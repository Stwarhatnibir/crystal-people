// Server-side Supabase client. Uses the service role key, so it must never be
// imported from a client component. RLS is enabled on the table with no public
// policies, so the browser (anon key) cannot read or write reviews directly;
// every request goes through our API routes, which enforce the role rules.
import { createClient } from '@supabase/supabase-js';

let client = null;

export function db() {
  if (client) return client;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error('Supabase is not configured: set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY');
  }
  client = createClient(url, key, { auth: { persistSession: false } });
  return client;
}

export const REVIEW_COLUMNS =
  'id, employee_id, employee_name, manager_id, review_month, output_quality, attendance, teamwork, overall_score, comment, ai_assisted, created_at, updated_at';

export async function getEmployeeHistory(employeeId) {
  const { data, error } = await db()
    .from('reviews')
    .select(REVIEW_COLUMNS)
    .eq('employee_id', employeeId)
    .order('review_month', { ascending: true });
  if (error) throw error;
  return data || [];
}
