import crypto from 'node:crypto';
import type { AstroCookies } from 'astro';

const COOKIE_NAME = 'ts_admin_session';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes

const failedAttempts = new Map<string, { count: number; lockedUntil: number }>();

function readEnv(key: string): string {
  const proc = typeof process !== 'undefined' ? process.env[key] : undefined;
  const meta = (import.meta.env as Record<string, string | undefined> | undefined)?.[key];
  return (proc ?? meta ?? '').trim();
}

export function isAdminConfigured(): boolean {
  return Boolean(
    readEnv('ADMIN_EMAIL') &&
      readEnv('ADMIN_PASSWORD_HASH') &&
      readEnv('ADMIN_SESSION_SECRET')
  );
}

export function verifyAdminCredentials(email: string, password: string): boolean {
  const expectedEmail = readEnv('ADMIN_EMAIL').toLowerCase();
  const storedHash = readEnv('ADMIN_PASSWORD_HASH');
  if (!expectedEmail || !storedHash || !email || !password) return false;

  const normalizedEmail = email.trim().toLowerCase();
  const emailBufA = Buffer.from(normalizedEmail);
  const emailBufB = Buffer.from(expectedEmail);
  const emailMatch =
    emailBufA.length === emailBufB.length && crypto.timingSafeEqual(emailBufA, emailBufB);

  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;

  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(keyHex, 'hex');
    if (derived.length !== expected.length) return false;
    const passMatch = crypto.timingSafeEqual(derived, expected);
    return emailMatch && passMatch;
  } catch {
    return false;
  }
}

export function checkRateLimit(ip: string): { allowed: boolean; retryAfterSec: number } {
  const record = failedAttempts.get(ip);
  if (!record) return { allowed: true, retryAfterSec: 0 };
  const now = Date.now();
  if (record.lockedUntil > now) {
    return { allowed: false, retryAfterSec: Math.ceil((record.lockedUntil - now) / 1000) };
  }
  if (record.lockedUntil > 0 && record.lockedUntil <= now) {
    failedAttempts.delete(ip);
  }
  return { allowed: true, retryAfterSec: 0 };
}

export function recordFailedAttempt(ip: string): void {
  const now = Date.now();
  const record = failedAttempts.get(ip) ?? { count: 0, lockedUntil: 0 };
  record.count += 1;
  if (record.count >= MAX_ATTEMPTS) {
    record.lockedUntil = now + LOCKOUT_MS;
    record.count = 0;
  }
  failedAttempts.set(ip, record);
}

export function clearFailedAttempts(ip: string): void {
  failedAttempts.delete(ip);
}

function signPayload(payloadB64: string): string {
  const secret = readEnv('ADMIN_SESSION_SECRET');
  return crypto.createHmac('sha256', secret).update(payloadB64).digest('base64url');
}

export function createSessionToken(email: string): string {
  const payload = JSON.stringify({
    email: email.trim().toLowerCase(),
    exp: Date.now() + SESSION_TTL_MS,
  });
  const payloadB64 = Buffer.from(payload, 'utf8').toString('base64url');
  const sig = signPayload(payloadB64);
  return `${payloadB64}.${sig}`;
}

export function verifySessionToken(token: string | undefined): { email: string } | null {
  if (!token || !isAdminConfigured()) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sig] = parts;
  if (!payloadB64 || !sig) return null;

  try {
    const expectedSig = signPayload(payloadB64);
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    if (!payload?.email || typeof payload.exp !== 'number' || payload.exp < Date.now()) {
      return null;
    }
    return { email: payload.email };
  } catch {
    return null;
  }
}

export function getAdminSession(cookies: AstroCookies): { email: string } | null {
  const token = cookies.get(COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export function setAdminSessionCookie(cookies: AstroCookies, token: string): void {
  cookies.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: import.meta.env.PROD,
    path: '/',
    maxAge: SESSION_TTL_MS / 1000,
  });
}

export function clearAdminSessionCookie(cookies: AstroCookies): void {
  cookies.delete(COOKIE_NAME, { path: '/' });
}
