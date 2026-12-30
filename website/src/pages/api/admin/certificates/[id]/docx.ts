import type { APIRoute } from 'astro';
import { getAdminSession } from '../../../../../lib/adminAuth';
import { getCertificateById } from '../../../../../lib/certificates';
import { buildDocxFilename, generateProposalPackDocx } from '../../../../../lib/proposalDocx';

export const GET: APIRoute = async ({ cookies, params }) => {
  const session = getAdminSession(cookies);
  if (!session) {
    return new Response('Unauthorized', { status: 401 });
  }

  const id = params.id ?? '';
  const cert = await getCertificateById(id);
  if (!cert) {
    return new Response('Certificate not found', { status: 404 });
  }

  try {
    const buffer = await generateProposalPackDocx(cert);
    const filename = buildDocxFilename(cert);
    return new Response(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type':
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    console.error('[docx] Generation error:', err);
    return new Response('Failed to generate proposal pack document.', { status: 500 });
  }
};
