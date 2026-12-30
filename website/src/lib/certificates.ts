import { getCollection } from 'astro:content';
import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import standardCapabilitiesJson from '../data/certificateCapabilities.json';
import { ensureCertificatesTable, getPool, isDbConfigured } from './db';

export type CapabilityState = 'active' | 'upcoming' | 'excluded';
export type CertificateTier = 'Core Verified' | 'Operations Verified' | 'Full-Spectrum Verified';
export type CertificateStatus = 'active' | 'expired' | 'revoked';

export interface StandardCapabilityDef {
  id: string;
  name: string;
  tag: string;
  desc: string;
  buyerBenefitTitle?: string;
  buyerBenefitDesc?: string;
}

export interface CustomCapability {
  name: string;
  tag: string;
  desc: string;
  status: 'active' | 'upcoming';
  buyerBenefitTitle?: string;
  buyerBenefitDesc?: string;
}

export interface ResolvedCapability {
  name: string;
  tag: string;
  desc: string;
  status: 'active' | 'upcoming';
  buyerBenefitTitle?: string;
  buyerBenefitDesc?: string;
}

export interface CertificateRecord {
  certificateId: string;
  clientName: string;
  industry: string;
  tier: CertificateTier;
  status: CertificateStatus;
  issuedDate: string;
  validUntil: string;
  signatoryName: string;
  signatoryTitle: string;
  customNote?: string | null;
  capabilities: Record<string, CapabilityState>;
  customCapabilities: CustomCapability[];
  clientLogoBase64?: string | null;
  updatedAt?: string | null;
  source?: 'mysql' | 'json';
}

export const COMPANY_LEGAL_NAME = 'TechSeed Lanka (Pvt) Ltd';
export const COMPANY_REG_NO = 'PV 00216836';
export const STANDARD_CAPABILITIES: StandardCapabilityDef[] = standardCapabilitiesJson;

export function emptyCapabilitiesMap(): Record<string, CapabilityState> {
  const map: Record<string, CapabilityState> = {};
  for (const cap of STANDARD_CAPABILITIES) {
    map[cap.id] = 'excluded';
  }
  return map;
}

export function normalizeCertificateId(raw: string): string {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '');
}

export function resolveCapabilities(cert: CertificateRecord): {
  active: ResolvedCapability[];
  upcoming: ResolvedCapability[];
} {
  const active: ResolvedCapability[] = [];
  const upcoming: ResolvedCapability[] = [];

  for (const cap of STANDARD_CAPABILITIES) {
    const state = cert.capabilities?.[cap.id] ?? 'excluded';
    if (state === 'active') {
      active.push({
        name: cap.name,
        tag: cap.tag,
        desc: cap.desc,
        status: 'active',
        buyerBenefitTitle: cap.buyerBenefitTitle,
        buyerBenefitDesc: cap.buyerBenefitDesc,
      });
    } else if (state === 'upcoming') {
      upcoming.push({
        name: cap.name,
        tag: cap.tag,
        desc: cap.desc,
        status: 'upcoming',
        buyerBenefitTitle: cap.buyerBenefitTitle,
        buyerBenefitDesc: cap.buyerBenefitDesc,
      });
    }
  }

  for (const custom of cert.customCapabilities ?? []) {
    if (!custom?.name?.trim()) continue;
    const item: ResolvedCapability = {
      name: custom.name.trim(),
      tag: (custom.tag || 'Custom').trim(),
      desc: (custom.desc || '').trim(),
      status: custom.status === 'upcoming' ? 'upcoming' : 'active',
      buyerBenefitTitle: custom.buyerBenefitTitle?.trim() || undefined,
      buyerBenefitDesc: custom.buyerBenefitDesc?.trim() || undefined,
    };
    if (item.status === 'upcoming') upcoming.push(item);
    else active.push(item);
  }

  return { active, upcoming };
}

export function computeEffectiveStatus(cert: Pick<CertificateRecord, 'status' | 'validUntil'>): CertificateStatus {
  if (cert.status === 'revoked') return 'revoked';
  const todayISO = new Date().toISOString().slice(0, 10);
  if (cert.status === 'expired' || (cert.validUntil && cert.validUntil < todayISO)) {
    return 'expired';
  }
  return 'active';
}

interface CertRow extends RowDataPacket {
  certificate_id: string;
  client_name: string;
  industry: string;
  tier: string;
  status: string;
  issued_date: string;
  valid_until: string;
  signatory_name: string;
  signatory_title: string;
  custom_note: string | null;
  capabilities_json: string;
  custom_capabilities_json: string;
  client_logo_base64: string | null;
  updated_at: Date | string | null;
}

function rowToRecord(row: CertRow): CertificateRecord {
  let capabilities = emptyCapabilitiesMap();
  try {
    const parsed = JSON.parse(row.capabilities_json || '{}');
    if (parsed && typeof parsed === 'object') {
      for (const cap of STANDARD_CAPABILITIES) {
        const val = parsed[cap.id];
        if (val === 'active' || val === 'upcoming' || val === 'excluded') {
          capabilities[cap.id] = val;
        }
      }
    }
  } catch {
    // keep defaults
  }

  let customCapabilities: CustomCapability[] = [];
  try {
    const parsed = JSON.parse(row.custom_capabilities_json || '[]');
    if (Array.isArray(parsed)) {
      customCapabilities = parsed
        .filter((c) => c && typeof c.name === 'string' && c.name.trim())
        .map((c) => ({
          name: c.name.trim(),
          tag: typeof c.tag === 'string' && c.tag.trim() ? c.tag.trim() : 'Custom',
          desc: typeof c.desc === 'string' ? c.desc.trim() : '',
          status: c.status === 'upcoming' ? 'upcoming' : 'active',
          buyerBenefitTitle:
            typeof c.buyerBenefitTitle === 'string' && c.buyerBenefitTitle.trim()
              ? c.buyerBenefitTitle.trim()
              : undefined,
          buyerBenefitDesc:
            typeof c.buyerBenefitDesc === 'string' && c.buyerBenefitDesc.trim()
              ? c.buyerBenefitDesc.trim()
              : undefined,
        }));
    }
  } catch {
    // keep empty
  }

  const tier: CertificateTier =
    row.tier === 'Core Verified' || row.tier === 'Full-Spectrum Verified'
      ? row.tier
      : 'Operations Verified';

  const status: CertificateStatus =
    row.status === 'expired' || row.status === 'revoked' ? row.status : 'active';

  return {
    certificateId: row.certificate_id,
    clientName: row.client_name,
    industry: row.industry || 'Security & Guarding Services',
    tier,
    status,
    issuedDate: row.issued_date,
    validUntil: row.valid_until,
    signatoryName: (row.signatory_name ?? '').trim(),
    signatoryTitle: row.signatory_title || 'Director — TechSeed Lanka (Pvt) Ltd',
    customNote: row.custom_note || null,
    capabilities,
    customCapabilities,
    clientLogoBase64: row.client_logo_base64 || null,
    updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : null,
    source: 'mysql',
  };
}

async function listJsonFallback(): Promise<CertificateRecord[]> {
  try {
    const entries = await getCollection('certificates');
    return entries.map((entry) => ({
      certificateId: entry.data.certificateId,
      clientName: entry.data.clientName,
      industry: entry.data.industry,
      tier: entry.data.tier,
      status: entry.data.status,
      issuedDate: entry.data.issuedDate,
      validUntil: entry.data.validUntil,
      signatoryName: entry.data.signatoryName,
      signatoryTitle: entry.data.signatoryTitle,
      customNote: entry.data.customNote ?? null,
      capabilities: { ...emptyCapabilitiesMap(), ...entry.data.capabilities },
      customCapabilities: entry.data.customCapabilities ?? [],
      clientLogoBase64: null,
      updatedAt: null,
      source: 'json',
    }));
  } catch {
    return [];
  }
}

export async function listCertificates(): Promise<{
  records: CertificateRecord[];
  usingDb: boolean;
  dbError?: string;
}> {
  if (!isDbConfigured()) {
    return { records: await listJsonFallback(), usingDb: false };
  }

  try {
    await ensureCertificatesTable();
    const pool = getPool();
    if (!pool) return { records: await listJsonFallback(), usingDb: false };
    const [rows] = await pool.query<CertRow[]>(
      'SELECT * FROM certificates ORDER BY created_at DESC, id DESC'
    );
    return { records: rows.map(rowToRecord), usingDb: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Database query failed';
    console.error('[certificates] MySQL list error:', message);
    return { records: await listJsonFallback(), usingDb: false, dbError: message };
  }
}

export async function getCertificateById(rawId: string): Promise<CertificateRecord | null> {
  const target = normalizeCertificateId(rawId);
  if (!target) return null;

  if (isDbConfigured()) {
    try {
      await ensureCertificatesTable();
      const pool = getPool();
      if (pool) {
        const [rows] = await pool.query<CertRow[]>(
          'SELECT * FROM certificates WHERE UPPER(certificate_id) = ? LIMIT 1',
          [target]
        );
        if (rows.length > 0) {
          return rowToRecord(rows[0]);
        }
      }
    } catch (err) {
      console.error('[certificates] MySQL lookup error:', err);
    }
  }

  const fallback = await listJsonFallback();
  return fallback.find((item) => normalizeCertificateId(item.certificateId) === target) ?? null;
}

export async function getNextCertificateId(year = new Date().getFullYear()): Promise<string> {
  const prefix = `TSL-DWO-${year}-`;
  let maxSeq = 0;

  const { records } = await listCertificates();
  for (const r of records) {
    if (r.certificateId.toUpperCase().startsWith(prefix)) {
      const tail = r.certificateId.slice(prefix.length);
      if (/^\d+$/.test(tail)) {
        const num = Number(tail);
        if (num > maxSeq) maxSeq = num;
      }
    }
  }

  return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
}

export interface UpsertCertificateInput {
  certificateId: string;
  clientName: string;
  industry: string;
  tier: CertificateTier;
  status: CertificateStatus;
  issuedDate: string;
  validUntil: string;
  signatoryName: string;
  signatoryTitle: string;
  customNote?: string | null;
  capabilities: Record<string, CapabilityState>;
  customCapabilities: CustomCapability[];
  clientLogoBase64?: string | null;
  preserveExistingLogo?: boolean;
}

export async function upsertCertificate(input: UpsertCertificateInput): Promise<void> {
  if (!isDbConfigured()) {
    throw new Error(
      'MySQL database is not configured. Set DB_HOST, DB_USER, DB_PASSWORD, and DB_NAME in your environment variables.'
    );
  }
  await ensureCertificatesTable();
  const pool = getPool();
  if (!pool) {
    throw new Error('MySQL connection pool is unavailable.');
  }

  const certId = normalizeCertificateId(input.certificateId);
  if (!certId) {
    throw new Error('Certificate ID is required.');
  }

  let logoValue: string | null = input.clientLogoBase64 ?? null;
  if (input.preserveExistingLogo) {
    const [existing] = await pool.query<CertRow[]>(
      'SELECT client_logo_base64 FROM certificates WHERE UPPER(certificate_id) = ? LIMIT 1',
      [certId]
    );
    if (existing.length > 0) {
      logoValue = existing[0].client_logo_base64;
    }
  }

  await pool.query<ResultSetHeader>(
    `INSERT INTO certificates (
      certificate_id, client_name, industry, tier, status,
      issued_date, valid_until, signatory_name, signatory_title,
      custom_note, capabilities_json, custom_capabilities_json, client_logo_base64
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE
      client_name = VALUES(client_name),
      industry = VALUES(industry),
      tier = VALUES(tier),
      status = VALUES(status),
      issued_date = VALUES(issued_date),
      valid_until = VALUES(valid_until),
      signatory_name = VALUES(signatory_name),
      signatory_title = VALUES(signatory_title),
      custom_note = VALUES(custom_note),
      capabilities_json = VALUES(capabilities_json),
      custom_capabilities_json = VALUES(custom_capabilities_json),
      client_logo_base64 = VALUES(client_logo_base64)`,
    [
      certId,
      input.clientName.trim(),
      input.industry.trim() || 'Security & Guarding Services',
      input.tier,
      input.status,
      input.issuedDate.trim(),
      input.validUntil.trim(),
      input.signatoryName.trim(),
      input.signatoryTitle.trim() || 'Director — TechSeed Lanka (Pvt) Ltd',
      input.customNote?.trim() || null,
      JSON.stringify(input.capabilities),
      JSON.stringify(input.customCapabilities),
      logoValue,
    ]
  );
}

export async function deleteCertificate(rawId: string): Promise<boolean> {
  if (!isDbConfigured()) {
    throw new Error('MySQL database is not configured.');
  }
  await ensureCertificatesTable();
  const pool = getPool();
  if (!pool) return false;
  const certId = normalizeCertificateId(rawId);
  const [result] = await pool.query<ResultSetHeader>(
    'DELETE FROM certificates WHERE UPPER(certificate_id) = ?',
    [certId]
  );
  return result.affectedRows > 0;
}
