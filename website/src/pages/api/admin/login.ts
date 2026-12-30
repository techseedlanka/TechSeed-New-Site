import type { APIRoute } from 'astro';
import {
  checkRateLimit,
  clearFailedAttempts,
  createSessionToken,
  isAdminConfigured,
  recordFailedAttempt,
  setAdminSessionCookie,
  verifyAdminCredentials,
} from '../../../lib/adminAuth';

export const POST: APIRoute = async ({ request, cookies, clientAddress }) => {
  if (!isAdminConfigured()) {
    return new Response(
      JSON.stringify({
        ok: false,
        error: 'Admin credentials are not configured on the server (.env missing).',
      }),
      { status: 503, headers: { 'Content-Type': 'application/json' } }
    );
  }

  const ip =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    clientAddress ||
    'unknown';

  const limit = checkRateLimit(ip);
  if (!limit.allowed) {
    return new Response(
      JSON.stringify({
        ok: false,
        error: `Too many failed attempts. Try again in ${Math.ceil(limit.retryAfterSec / 60)} minute(s).`,
      }),
      { status: 429, headers: { 'Content-Type': 'application/json' } }
    );
  }

  let email = '';
  let password = '';
  try {
    const body = await request.json();
    email = String(body?.email ?? '');
    password = String(body?.password ?? '');
  } catch {
    return new Response(JSON.stringify({ ok: false, error: 'Invalid request payload.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (!verifyAdminCredentials(email, password)) {
    recordFailedAttempt(ip);
    return new Response(JSON.stringify({ ok: false, error: 'Invalid email or password.' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  clearFailedAttempts(ip);
  const token = createSessionToken(email);
  setAdminSessionCookie(cookies, token);

  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
};
