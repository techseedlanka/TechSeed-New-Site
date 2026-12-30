import type { APIRoute } from 'astro';
import { getAdminSession } from '../../../../lib/adminAuth';
import { deleteCertificate } from '../../../../lib/certificates';

export const DELETE: APIRoute = async ({ cookies, params }) => {
  const session = getAdminSession(cookies);
  if (!session) {
    return new Response(JSON.stringify({ ok: false, error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const id = params.id ?? '';
  if (!id) {
    return new Response(JSON.stringify({ ok: false, error: 'Missing certificate ID.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const deleted = await deleteCertificate(id);
    if (!deleted) {
      return new Response(JSON.stringify({ ok: false, error: 'Certificate not found in MySQL.' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Delete failed.';
    return new Response(JSON.stringify({ ok: false, error: message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
