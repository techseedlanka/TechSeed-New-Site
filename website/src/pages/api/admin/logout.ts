import type { APIRoute } from 'astro';
import { clearAdminSessionCookie } from '../../../lib/adminAuth';

export const POST: APIRoute = async ({ cookies, redirect, request }) => {
  clearAdminSessionCookie(cookies);
  const accept = request.headers.get('accept') || '';
  if (accept.includes('application/json')) {
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  return redirect('/admin/login');
};
