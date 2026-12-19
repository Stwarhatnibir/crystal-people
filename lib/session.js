// Minimal signed-cookie session (HMAC-SHA256). Server-only.
import crypto from 'crypto';
import { cookies } from 'next/headers';
import { findUserById, findUserByUsername } from './users';

export const COOKIE_NAME = 'cp_session';
const MAX_AGE_SECONDS = 60 * 60 * 8; // 8 hours

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s && process.env.NODE_ENV === 'production') {
    throw new Error('SESSION_SECRET is not set');
  }
  return s || 'dev-only-insecure-secret';
}

const b64url = (buf) => Buffer.from(buf).toString('base64url');

function hmac(data) {
  return crypto.createHmac('sha256', secret()).update(data).digest('base64url');
}

export function signSession(userId) {
  const payload = b64url(JSON.stringify({ uid: userId, exp: Date.now() + MAX_AGE_SECONDS * 1000 }));
  return `${payload}.${hmac(payload)}`;
}

export function verifySession(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const expected = hmac(payload);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data.exp || data.exp < Date.now()) return null;
    return findUserById(data.uid);
  } catch {
    return null;
  }
}

export async function getSessionUser() {
  const store = await cookies();
  return verifySession(store.get(COOKIE_NAME)?.value);
}

export function checkCredentials(username, password) {
  const user = findUserByUsername(username);
  const expected = process.env.DEMO_PASSWORD || 'crystal123';
  if (!user || password !== expected) return null;
  return user;
}

export const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  path: '/',
  maxAge: MAX_AGE_SECONDS,
};
