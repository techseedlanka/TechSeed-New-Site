import type { APIRoute } from 'astro';
import sharp from 'sharp';
import { getAdminSession } from '../../../../lib/adminAuth';
import {
  STANDARD_CAPABILITIES,
  emptyCapabilitiesMap,
  getNextCertificateId,
  listCertificates,
  normalizeCertificateId,
  upsertCertificate,
  type CapabilityState,
  type CertificateStatus,
  type CertificateTier,
  type CustomCapability,
} from '../../../../lib/certificates';

const MAX_LOGO_BYTES = 3 * 1024 * 1024;
const ALLOWED_MIME = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp']);

function sanitizeTier(val: unknown): CertificateTier {
  if (val === 'Core Verified' || val === 'Full-Spectrum Verified') return val;
  return 'Operations Verified';
}

function sanitizeStatus(val: unknown): CertificateStatus {
  if (val === 'expired' || val === 'revoked') return val;
  return 'active';
}

function sanitizeCapabilities(raw: unknown): Record<string, CapabilityState> {
  const result = emptyCapabilitiesMap();
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    for (const cap of STANDARD_CAPABILITIES) {
      const v = obj[cap.id];
      if (v === 'active' || v === 'upcoming' || v === 'excluded') {
        result[cap.id] = v;
      }
    }
  }
  return result;
}

function sanitizeCustomCapabilities(raw: unknown): CustomCapability[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item) => item && typeof (item as CustomCapability).name === 'string' && (item as CustomCapability).name.trim())
    .map((item) => {
      const obj = item as Record<string, unknown>;
      return {
        name: String(obj.name).trim(),
        tag: typeof obj.tag === 'string' && obj.tag.trim() ? obj.tag.trim() : 'Custom',
        desc: typeof obj.desc === 'string' ? obj.desc.trim() : '',
        status: obj.status === 'upcoming' ? 'upcoming' : 'active',
        ...(typeof obj.buyerBenefitTitle === 'string' && obj.buyerBenefitTitle.trim()
          ? { buyerBenefitTitle: obj.buyerBenefitTitle.trim() }
          : {}),
        ...(typeof obj.buyerBenefitDesc === 'string' && obj.buyerBenefitDesc.trim()
          ? { buyerBenefitDesc: obj.buyerBenefitDesc.trim() }
          : {}),
      };
    });
}

export const GET: APIRoute = async ({ cookies }) => {
  const session = getAdminSession(cookies);
  if (!session) {
    return new Response(JSON.stringify({ ok: false, error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const [{ records, usingDb, dbError }, nextId] = await Promise.all([
    listCertificates(),
    getNextCertificateId(),
  ]);

  return new Response(JSON.stringify({ ok: true, usingDb, dbError, nextId, records }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
};

export const POST: APIRoute = async ({ cookies, request }) => {
  const session = getAdminSession(cookies);
  if (!session) {
    return new Response(JSON.stringify({ ok: false, error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const contentType = request.headers.get('content-type') || '';
    let certificateId = '';
    let clientName = '';
    let industry = 'Security & Guarding Services';
    let tier: CertificateTier = 'Operations Verified';
    let status: CertificateStatus = 'active';
    let issuedDate = '';
    let validUntil = '';
    let signatoryName = 'Authorized Signatory';
    let signatoryTitle = 'Director — TechSeed Lanka (Pvt) Ltd';
    let customNote: string | null = null;
    let capabilities = emptyCapabilitiesMap();
    let customCapabilities: CustomCapability[] = [];
    let clientLogoBase64: string | null = null;
    let preserveExistingLogo = true;

    if (contentType.includes('multipart/form-data')) {
      const form = await request.formData();
      certificateId = normalizeCertificateId(String(form.get('certificateId') ?? ''));
      clientName = String(form.get('clientName') ?? '').trim();
      industry = String(form.get('industry') ?? '').trim() || 'Security & Guarding Services';
      tier = sanitizeTier(form.get('tier'));
      status = sanitizeStatus(form.get('status'));
      issuedDate = String(form.get('issuedDate') ?? '').trim();
      validUntil = String(form.get('validUntil') ?? '').trim();
      signatoryName = String(form.get('signatoryName') ?? '').trim();
      signatoryTitle =
        String(form.get('signatoryTitle') ?? '').trim() || 'Director — TechSeed Lanka (Pvt) Ltd';
      const noteRaw = String(form.get('customNote') ?? '').trim();
      customNote = noteRaw || null;

      try {
        capabilities = sanitizeCapabilities(JSON.parse(String(form.get('capabilities') ?? '{}')));
      } catch {
        return new Response(JSON.stringify({ ok: false, error: 'Invalid capabilities data.' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      try {
        customCapabilities = sanitizeCustomCapabilities(
          JSON.parse(String(form.get('customCapabilities') ?? '[]'))
        );
      } catch {
        return new Response(
          JSON.stringify({ ok: false, error: 'Invalid custom capabilities data.' }),
          { status: 400, headers: { 'Content-Type': 'application/json' } }
        );
      }

      const removeLogo = String(form.get('removeLogo') ?? '') === 'true';
      const logoEntry = form.get('clientLogo');

      if (logoEntry && typeof logoEntry !== 'string' && logoEntry.size > 0) {
        if (!ALLOWED_MIME.has(logoEntry.type)) {
          return new Response(
            JSON.stringify({ ok: false, error: 'Logo must be a PNG, JPG, or WebP image.' }),
            { status: 400, headers: { 'Content-Type': 'application/json' } }
          );
        }
        if (logoEntry.size > MAX_LOGO_BYTES) {
          return new Response(
            JSON.stringify({ ok: false, error: 'Logo image must be 3 MB or smaller.' }),
            { status: 400, headers: { 'Content-Type': 'application/json' } }
          );
        }
        const rawBuf = Buffer.from(await logoEntry.arrayBuffer());
        const optimized = await sharp(rawBuf)
          .resize({ width: 360, height: 140, fit: 'inside', withoutEnlargement: true })
          .png({ compressionLevel: 9 })
          .toBuffer();
        clientLogoBase64 = `data:image/png;base64,${optimized.toString('base64')}`;
        preserveExistingLogo = false;
      } else if (removeLogo) {
        clientLogoBase64 = null;
        preserveExistingLogo = false;
      }
    } else {
      const body = await request.json();
      certificateId = normalizeCertificateId(String(body?.certificateId ?? ''));
      clientName = String(body?.clientName ?? '').trim();
      industry = String(body?.industry ?? '').trim() || 'Security & Guarding Services';
      tier = sanitizeTier(body?.tier);
      status = sanitizeStatus(body?.status);
      issuedDate = String(body?.issuedDate ?? '').trim();
      validUntil = String(body?.validUntil ?? '').trim();
      signatoryName = String(body?.signatoryName ?? '').trim();
      signatoryTitle =
        String(body?.signatoryTitle ?? '').trim() || 'Director — TechSeed Lanka (Pvt) Ltd';
      customNote = typeof body?.customNote === 'string' && body.customNote.trim() ? body.customNote.trim() : null;
      capabilities = sanitizeCapabilities(body?.capabilities);
      customCapabilities = sanitizeCustomCapabilities(body?.customCapabilities);
      if (typeof body?.clientLogoDataUrl === 'string' && body.clientLogoDataUrl.startsWith('data:image/')) {
        const match = body.clientLogoDataUrl.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=\s]+)$/);
        if (!match) {
          return new Response(
            JSON.stringify({ ok: false, error: 'Logo must be a valid PNG, JPG, or WebP image.' }),
            { status: 400, headers: { 'Content-Type': 'application/json' } }
          );
        }
        const rawBuf = Buffer.from(match[2], 'base64');
        if (rawBuf.length > 4 * 1024 * 1024) {
          return new Response(
            JSON.stringify({ ok: false, error: 'Logo image must be 4 MB or smaller.' }),
            { status: 400, headers: { 'Content-Type': 'application/json' } }
          );
        }
        const optimized = await sharp(rawBuf)
          .resize({ width: 360, height: 140, fit: 'inside', withoutEnlargement: true })
          .png({ compressionLevel: 9 })
          .toBuffer();
        clientLogoBase64 = `data:image/png;base64,${optimized.toString('base64')}`;
        preserveExistingLogo = false;
      } else if (body?.removeLogo === true) {
        clientLogoBase64 = null;
        preserveExistingLogo = false;
      }
    }

    if (!certificateId || !clientName || !issuedDate || !validUntil) {
      return new Response(
        JSON.stringify({
          ok: false,
          error: 'Certificate ID, Client Name, Issued Date, and Valid Until Date are required.',
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    await upsertCertificate({
      certificateId,
      clientName,
      industry,
      tier,
      status,
      issuedDate,
      validUntil,
      signatoryName,
      signatoryTitle,
      customNote,
      capabilities,
      customCapabilities,
      clientLogoBase64,
      preserveExistingLogo,
    });

    return new Response(JSON.stringify({ ok: true, certificateId }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to save certificate.';
    return new Response(JSON.stringify({ ok: false, error: message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
