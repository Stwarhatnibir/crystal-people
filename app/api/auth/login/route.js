import { NextResponse } from 'next/server';
import { checkCredentials, signSession, COOKIE_NAME, cookieOptions } from '@/lib/session';

export async function POST(req) {
  const { username, password } = await req.json().catch(() => ({}));
  const user = checkCredentials(username, password);
  if (!user) return NextResponse.json({ error: 'Invalid username or password' }, { status: 401 });
  const res = NextResponse.json({ user });
  res.cookies.set(COOKIE_NAME, signSession(user.id), cookieOptions);
  return res;
}
