import { NextResponse } from 'next/server';
import { getSessionUser } from './session';

export const json = (data, status = 200) => NextResponse.json(data, { status });
export const fail = (message, status = 400) => NextResponse.json({ error: message }, { status });

// Returns [user, null] or [null, errorResponse]
export async function requireUser(role) {
  const user = await getSessionUser();
  if (!user) return [null, fail('Not signed in', 401)];
  if (role && user.role !== role) return [null, fail('Forbidden', 403)];
  return [user, null];
}

export function normaliseMonth(value) {
  // Accepts "YYYY-MM" or "YYYY-MM-DD"; returns "YYYY-MM-01" or null.
  const m = /^(\d{4})-(\d{2})/.exec(String(value || ''));
  if (!m) return null;
  const mm = Number(m[2]);
  if (mm < 1 || mm > 12) return null;
  return `${m[1]}-${m[2]}-01`;
}

export function validScore(v) {
  return Number.isInteger(v) && v >= 1 && v <= 5;
}
