import fs from 'node:fs/promises';
import path from 'node:path';
import QRCode from 'qrcode';
import sharp from 'sharp';
import {
  AlignmentType,
  BorderStyle,
  Document,
  ImageRun,
  Packer,
  PageBreak,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from 'docx';
import {
  COMPANY_LEGAL_NAME,
  COMPANY_REG_NO,
  resolveCapabilities,
  type CertificateRecord,
  type ResolvedCapability,
} from './certificates';

const TECHSEED_MARK_PATHS = `
  <path d="M111.3,27.79c-27.74-5.6-51.62,10.28-53.46,11.54-3.11,2.13-25.46,18-30.39,47.55-5.09,30.54,10.46,63.35,37.71,77.38,23,11.87,46.17,6,51.77,4.5,16.24-4.38,29.9-17.24,56.55-42.77,21.63-20.72,40.24-40.52,40.24-40.52C233,65,247.7,47.7,265.49,45.52a65.83,65.83,0,0,1,20.82,1.12,57.74,57.74,0,0,1,14.92,5.91,95.81,95.81,0,0,0-25.33,11c-4.56,2.83-9,6.14-16.32,12.67a281.26,281.26,0,0,0-26.16,26.73s-15,17.61-40,41.83c-28.51,27.68-44.23,42.57-69.78,49.05a99.84,99.84,0,0,1-37.14,2.25c-10.48-1.35-42.2-7.17-65.28-36C-3.67,128.87-.18,93.74.63,87,4.49,54.76,24.47,24.34,55,9.78c29.29-13.95,56.85-7.86,67-5.62a105.64,105.64,0,0,1,36.58,17.72c3.53,2.66,10.14,8.08,11.82,16.32.88,4.33-.18,6.59-.56,7.32-2.25,4.24-8,5.65-11.82,5.62-8.45,0-11.9-7.11-21.67-13.78C127,31,118,29.13,111.3,27.79Z"/>
  <path d="M272.19,169.27c27.83,5.11,51.44-11.18,53.25-12.47,3.08-2.19,25.15-18.43,29.56-48.07C359.56,78.1,343.43,45.57,316,32c-23.26-11.47-46.27-5.2-51.84-3.6-16.17,4.66-29.6,17.75-55.8,43.75-21.27,21.1-39.53,41.21-39.53,41.21-18.91,20.84-33.31,38.36-51.06,40.85a65.71,65.71,0,0,1-20.84-.76,57.39,57.39,0,0,1-15-5.64A95.82,95.82,0,0,0,107,136.41c4.51-2.9,8.93-6.29,16.1-12.94a282,282,0,0,0,25.7-27.19S163.49,78.41,188,53.76c28-28.17,43.48-43.33,68.91-50.26A100,100,0,0,1,294,.6c10.51,1.17,42.32,6.43,65.9,34.87,25.47,30.73,22.6,65.92,21.91,72.69-3.3,32.28-22.75,63.05-53.05,78.13-29,14.46-56.7,8.85-66.85,6.8A105.87,105.87,0,0,1,225,176c-3.57-2.59-10.28-7.9-12.1-16.11-1-4.31.07-6.59.44-7.32,2.18-4.29,7.9-5.79,11.72-5.84,8.44-.1,12,6.91,21.9,13.41C256.47,166.38,265.52,168,272.19,169.27Z"/>
`;

const C = {
  navy: '0F172A',
  navyMid: '1E293B',
  blue: '1D4ED8',
  slate: '334155',
  muted: '64748B',
  lightBg: 'F8FAFC',
  borderLight: 'E2E8F0',
  borderMid: 'CBD5E1',
  emerald: '047857',
  emeraldBar: '10B981',
  amberBg: 'FFFBEB',
  amberBorder: 'D97706',
  amberLight: 'FCD34D',
  amberText: '92400E',
  amberBody: '78350F',
  white: 'FFFFFF',
};

const FONT = 'Calibri';
const MONO = 'Consolas';
const NO_BORDER = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
const NO_BORDERS = {
  top: NO_BORDER,
  bottom: NO_BORDER,
  left: NO_BORDER,
  right: NO_BORDER,
  insideHorizontal: NO_BORDER,
  insideVertical: NO_BORDER,
};

function escXml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function truncateText(str: string, max: number): string {
  const clean = str.trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

export function buildDocxFilename(cert: CertificateRecord): string {
  const slug = cert.clientName
    .replace(/\(pvt\)\s*ltd/gi, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
  return `${cert.certificateId}_${slug || 'Client'}_Technology_Proposal_Pack.docx`;
}

async function buildLogoPng(fill = '#FFFFFF'): Promise<Buffer> {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 382.27 196.86" fill="${fill}">${TECHSEED_MARK_PATHS}</svg>`;
  return sharp(Buffer.from(svg)).resize({ width: 260 }).png().toBuffer();
}

async function buildClientLogoPng(
  dataUrl: string | null | undefined
): Promise<{ buffer: Buffer; width: number; height: number } | null> {
  if (!dataUrl || !dataUrl.startsWith('data:image/')) return null;
  const idx = dataUrl.indexOf(',');
  if (idx === -1) return null;
  try {
    const raw = Buffer.from(dataUrl.slice(idx + 1), 'base64');
    const img = sharp(raw);
    const meta = await img.metadata();
    const maxW = 104;
    const maxH = 40;
    const w = meta.width || 100;
    const h = meta.height || 40;
    const ratio = Math.min(maxW / w, maxH / h, 1);
    const displayW = Math.max(18, Math.round(w * ratio));
    const displayH = Math.max(16, Math.round(h * ratio));
    const buffer = await img
      .resize({ width: displayW * 3, height: displayH * 3, fit: 'inside' })
      .png()
      .toBuffer();
    return { buffer, width: displayW, height: displayH };
  } catch {
    return null;
  }
}

async function buildQrPng(url: string): Promise<Buffer> {
  return QRCode.toBuffer(url, {
    type: 'png',
    width: 420,
    margin: 1,
    errorCorrectionLevel: 'Q',
    color: { dark: '#0F172A', light: '#FFFFFF' },
  });
}

async function buildWorkflowInfographicPng(): Promise<Buffer> {
  const svg = `
  <svg xmlns="http://www.w3.org/2000/svg" width="1360" height="320" viewBox="0 0 1360 320">
    <rect width="1360" height="320" rx="18" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="2"/>
    <text x="44" y="46" font-family="Consolas, monospace" font-size="18" font-weight="700" fill="#1D4ED8" letter-spacing="2">DIGITAL ACCOUNTABILITY WORKFLOW</text>
    <text x="1316" y="46" text-anchor="end" font-family="Arial, Helvetica, sans-serif" font-size="17" fill="#64748B">End-to-End Verified Control Cycle</text>

    <!-- Connector Arrows -->
    <g stroke="#2563EB" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <line x1="336" y1="180" x2="366" y2="180"/><polyline points="356,170 366,180 356,190"/>
      <line x1="664" y1="180" x2="694" y2="180"/><polyline points="684,170 694,180 684,190"/>
      <line x1="992" y1="180" x2="1022" y2="180"/><polyline points="1012,170 1022,180 1012,190"/>
    </g>

    <!-- Step 01 -->
    <rect x="38" y="76" width="292" height="208" rx="14" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="2"/>
    <rect x="38" y="76" width="292" height="8" rx="4" fill="#0F172A"/>
    <rect x="60" y="102" width="54" height="30" rx="6" fill="#0F172A"/>
    <text x="87" y="123" text-anchor="middle" font-family="Consolas, monospace" font-size="17" font-weight="700" fill="#FFFFFF">01</text>
    <text x="60" y="168" font-family="Arial, Helvetica, sans-serif" font-size="22" font-weight="700" fill="#0F172A">Site Data Capture</text>
    <text x="60" y="198" font-family="Arial, Helvetica, sans-serif" font-size="16" fill="#475569">Digital shift attendance, biometric</text>
    <text x="60" y="220" font-family="Arial, Helvetica, sans-serif" font-size="16" fill="#475569">sync, and GPS-verified Visiting</text>
    <text x="60" y="242" font-family="Arial, Helvetica, sans-serif" font-size="16" fill="#475569">Officer site inspections.</text>

    <!-- Step 02 -->
    <rect x="372" y="76" width="286" height="208" rx="14" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="2"/>
    <rect x="372" y="76" width="286" height="8" rx="4" fill="#1D4ED8"/>
    <rect x="394" y="102" width="54" height="30" rx="6" fill="#1D4ED8"/>
    <text x="421" y="123" text-anchor="middle" font-family="Consolas, monospace" font-size="17" font-weight="700" fill="#FFFFFF">02</text>
    <text x="394" y="168" font-family="Arial, Helvetica, sans-serif" font-size="22" font-weight="700" fill="#0F172A">Live Head Office View</text>
    <text x="394" y="198" font-family="Arial, Helvetica, sans-serif" font-size="16" fill="#475569">Central control room monitors</text>
    <text x="394" y="220" font-family="Arial, Helvetica, sans-serif" font-size="16" fill="#475569">real-time coverage, shortages,</text>
    <text x="394" y="242" font-family="Arial, Helvetica, sans-serif" font-size="16" fill="#475569">and instant shift exceptions.</text>

    <!-- Step 03 -->
    <rect x="700" y="76" width="286" height="208" rx="14" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="2"/>
    <rect x="700" y="76" width="286" height="8" rx="4" fill="#0F172A"/>
    <rect x="722" y="102" width="54" height="30" rx="6" fill="#0F172A"/>
    <text x="749" y="123" text-anchor="middle" font-family="Consolas, monospace" font-size="17" font-weight="700" fill="#FFFFFF">03</text>
    <text x="722" y="168" font-family="Arial, Helvetica, sans-serif" font-size="22" font-weight="700" fill="#0F172A">Approval Lock</text>
    <text x="722" y="198" font-family="Arial, Helvetica, sans-serif" font-size="16" fill="#475569">Multi-tier manager review locks</text>
    <text x="722" y="220" font-family="Arial, Helvetica, sans-serif" font-size="16" fill="#475569">verified shifts — preventing silent</text>
    <text x="722" y="242" font-family="Arial, Helvetica, sans-serif" font-size="16" fill="#475569">edits or month-end disputes.</text>

    <!-- Step 04 -->
    <rect x="1028" y="76" width="294" height="208" rx="14" fill="#0F172A"/>
    <rect x="1028" y="76" width="294" height="8" rx="4" fill="#10B981"/>
    <rect x="1050" y="102" width="54" height="30" rx="6" fill="#10B981"/>
    <text x="1077" y="123" text-anchor="middle" font-family="Consolas, monospace" font-size="17" font-weight="700" fill="#0F172A">04</text>
    <text x="1050" y="168" font-family="Arial, Helvetica, sans-serif" font-size="22" font-weight="700" fill="#FFFFFF">Audit-Ready Records</text>
    <text x="1050" y="198" font-family="Arial, Helvetica, sans-serif" font-size="16" fill="#CBD5E1">Accurate payroll, transparent</text>
    <text x="1050" y="220" font-family="Arial, Helvetica, sans-serif" font-size="16" fill="#CBD5E1">client invoicing, and traceable</text>
    <text x="1050" y="242" font-family="Arial, Helvetica, sans-serif" font-size="16" fill="#CBD5E1">compliance reporting on demand.</text>
  </svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

async function buildComparisonChartPng(clientName: string): Promise<Buffer> {
  const shortClient = escXml(truncateText(clientName.toUpperCase(), 38));
  const rows = [
    {
      label: 'Attendance Accuracy',
      trad: 'Manual logbooks prone to late edits',
      tradPct: 28,
      tech: 'Digital & biometric sync with locked audit trail',
      techPct: 96,
    },
    {
      label: 'Understaffing Prevention',
      trad: 'Shortfalls noticed days later or month-end',
      tradPct: 24,
      tech: 'Live cadre controls flag shortages immediately',
      techPct: 95,
    },
    {
      label: 'Field Inspection Proof',
      trad: 'Handwritten signatures; unverified location',
      tradPct: 22,
      tech: 'Geo-fenced GPS check-ins & timestamped logs',
      techPct: 94,
    },
    {
      label: 'Approval Governance',
      trad: 'Uncontrolled adjustments before billing',
      tradPct: 30,
      tech: 'Structured multi-tier manager sign-off lock',
      techPct: 97,
    },
    {
      label: 'Billing Transparency',
      trad: 'Lengthy manual tallying & invoice disputes',
      tradPct: 32,
      tech: 'Invoices backed by approved shift logs',
      techPct: 96,
    },
  ];

  const rowSvg = rows
    .map((r, i) => {
      const y = 166 + i * 114;
      const tradW = Math.round((r.tradPct / 100) * 340);
      const techW = Math.round((r.techPct / 100) * 410);
      return `
        <rect x="34" y="${y}" width="1292" height="98" rx="10" fill="${i % 2 === 0 ? '#FFFFFF' : '#F8FAFC'}" stroke="#E2E8F0" stroke-width="1.5"/>
        <text x="58" y="${y + 44}" font-family="Arial, Helvetica, sans-serif" font-size="21" font-weight="700" fill="#0F172A">${escXml(r.label)}</text>
        <text x="58" y="${y + 72}" font-family="Consolas, monospace" font-size="14" fill="#64748B">ASSURANCE DIMENSION 0${i + 1}</text>

        <!-- Traditional -->
        <text x="390" y="${y + 38}" font-family="Arial, Helvetica, sans-serif" font-size="16" fill="#64748B">✕  ${escXml(r.trad)}</text>
        <rect x="390" y="${y + 54}" width="340" height="16" rx="8" fill="#E2E8F0"/>
        <rect x="390" y="${y + 54}" width="${tradW}" height="16" rx="8" fill="#94A3B8"/>

        <!-- Tech-Enabled -->
        <rect x="772" y="${y + 8}" width="538" height="82" rx="8" fill="#EFF6FF" stroke="#BFDBFE" stroke-width="1.5"/>
        <text x="794" y="${y + 38}" font-family="Arial, Helvetica, sans-serif" font-size="16.5" font-weight="700" fill="#0F172A">✓  ${escXml(r.tech)}</text>
        <rect x="794" y="${y + 54}" width="410" height="16" rx="8" fill="#DBEAFE"/>
        <rect x="794" y="${y + 54}" width="${techW}" height="16" rx="8" fill="#1D4ED8"/>
        <text x="1222" y="${y + 68}" font-family="Consolas, monospace" font-size="17" font-weight="700" fill="#1D4ED8">${r.techPct}%</text>
      `;
    })
    .join('');

  const svg = `
  <svg xmlns="http://www.w3.org/2000/svg" width="1360" height="760" viewBox="0 0 1360 760">
    <rect width="1360" height="760" rx="18" fill="#FFFFFF" stroke="#0F172A" stroke-width="3"/>
    <rect width="1360" height="106" rx="16" fill="#0F172A"/>
    <rect y="94" width="1360" height="12" fill="#1D4ED8"/>
    <text x="44" y="46" font-family="Consolas, monospace" font-size="17" font-weight="700" fill="#60A5FA" letter-spacing="2">OPERATIONAL ASSURANCE COMPARISON</text>
    <text x="44" y="80" font-family="Arial, Helvetica, sans-serif" font-size="29" font-weight="700" fill="#FFFFFF">Why Choose a Technology-Enabled Service Provider</text>

    <!-- Column headers -->
    <text x="58" y="144" font-family="Consolas, monospace" font-size="15" font-weight="700" fill="#475569" letter-spacing="1">EVALUATION CRITERIA</text>
    <text x="390" y="144" font-family="Consolas, monospace" font-size="15" font-weight="700" fill="#64748B" letter-spacing="1">TRADITIONAL PAPER-BASED FIRMS</text>
    <rect x="772" y="120" width="538" height="34" rx="7" fill="#0F172A"/>
    <text x="1041" y="143" text-anchor="middle" font-family="Consolas, monospace" font-size="14.5" font-weight="700" fill="#6EE7B7" letter-spacing="0.8">${shortClient} (TECH-ENABLED)</text>

    ${rowSvg}
  </svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

async function loadDashboardPng(): Promise<{ buffer: Buffer; width: number; height: number } | null> {
  const candidates = [
    path.resolve(process.cwd(), 'public', 'assets', 'workforce-dashboard-doc.png'),
    path.resolve(process.cwd(), 'dist', 'client', 'assets', 'workforce-dashboard-doc.png'),
    path.resolve(process.cwd(), 'src', 'assets', 'images', 'WorkForceDashboard.png'),
  ];
  for (const p of candidates) {
    try {
      const raw = await fs.readFile(p);
      const img = sharp(raw);
      const meta = await img.metadata();
      const targetW = 515;
      const ratio = (meta.height || 902) / (meta.width || 1887);
      const targetH = Math.round(targetW * ratio);
      const buffer = await img.resize({ width: 1400, fit: 'inside' }).png().toBuffer();
      return { buffer, width: targetW, height: targetH };
    } catch {
      // try next path
    }
  }
  return null;
}

function miniPageHeader(label: string, certId: string): Table {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: NO_BORDER,
      left: NO_BORDER,
      right: NO_BORDER,
      bottom: { style: BorderStyle.SINGLE, size: 12, color: C.navy },
      insideHorizontal: NO_BORDER,
      insideVertical: NO_BORDER,
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 65, type: WidthType.PERCENTAGE },
            borders: NO_BORDERS,
            margins: { bottom: 75 },
            children: [
              new Paragraph({
                spacing: { before: 0, after: 0 },
                children: [
                  new TextRun({ text: label, bold: true, color: C.blue, size: 16, font: MONO }),
                ],
              }),
            ],
          }),
          new TableCell({
            width: { size: 35, type: WidthType.PERCENTAGE },
            borders: NO_BORDERS,
            margins: { bottom: 75 },
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                spacing: { before: 0, after: 0 },
                children: [
                  new TextRun({ text: certId, bold: true, color: C.navy, size: 16, font: MONO }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });
}

function activeSafeguardCell(cap: ResolvedCapability, dense: boolean): TableCell {
  return new TableCell({
    width: { size: 50, type: WidthType.PERCENTAGE },
    shading: { type: ShadingType.CLEAR, color: 'auto', fill: C.white },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 4, color: C.borderLight },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: C.borderLight },
      left: { style: BorderStyle.SINGLE, size: 14, color: C.emeraldBar },
      right: { style: BorderStyle.SINGLE, size: 4, color: C.borderLight },
    },
    margins: {
      top: dense ? 65 : 95,
      bottom: dense ? 65 : 95,
      left: 120,
      right: 110,
    },
    verticalAlign: VerticalAlign.TOP,
    children: [
      new Paragraph({
        spacing: { before: 0, after: 28, line: 215 },
        children: [
          new TextRun({ text: '✓ ', bold: true, color: C.emerald, size: dense ? 16 : 18, font: FONT }),
          new TextRun({ text: cap.name, bold: true, color: C.navy, size: dense ? 16 : 18, font: FONT }),
        ],
      }),
      new Paragraph({
        spacing: { before: 0, after: 24, line: dense ? 190 : 210 },
        children: [
          new TextRun({ text: cap.desc, color: C.slate, size: dense ? 14 : 15, font: FONT }),
        ],
      }),
      new Paragraph({
        spacing: { before: 0, after: 0 },
        children: [
          new TextRun({ text: `[${cap.tag}]`, bold: true, color: C.blue, size: 13, font: MONO }),
        ],
      }),
    ],
  });
}

export async function generateProposalPackDocx(cert: CertificateRecord): Promise<Buffer> {
  const { active, upcoming } = resolveCapabilities(cert);
  const verifyUrl = `https://techseed.lk/verify/${cert.certificateId}`;
  const shortVerifyUrl = `techseed.lk/verify/${cert.certificateId}`;
  const dense = active.length >= 8;

  const [whiteLogoPng, clientLogo, qrPng, workflowPng, comparisonPng, dashboardImg] =
    await Promise.all([
      buildLogoPng('#FFFFFF'),
      buildClientLogoPng(cert.clientLogoBase64),
      buildQrPng(verifyUrl),
      buildWorkflowInfographicPng(),
      buildComparisonChartPng(cert.clientName),
      loadDashboardPng(),
    ]);

  // ---------- PAGE 1: Executive Assurance & Active Controls ----------
  const mastheadCells: TableCell[] = [
    new TableCell({
      width: { size: clientLogo ? 50 : 66, type: WidthType.PERCENTAGE },
      borders: NO_BORDERS,
      verticalAlign: VerticalAlign.CENTER,
      shading: { type: ShadingType.CLEAR, color: 'auto', fill: C.navy },
      margins: { top: 240, bottom: 240, left: 220, right: 200 },
      children: [
        new Paragraph({
          spacing: { before: 0, after: 45 },
          children: [
            new ImageRun({
              data: whiteLogoPng,
              transformation: { width: 42, height: 22 },
              type: 'png',
            }),
            new TextRun({ text: '   ', size: 16 }),
            new TextRun({
              text: 'TECHSEED LANKA',
              bold: true,
              color: '93C5FD',
              size: 16,
              font: MONO,
            }),
          ],
        }),
        new Paragraph({
          spacing: { before: 0, after: 25 },
          children: [
            new TextRun({
              text: 'Technology Assurance Overview',
              bold: true,
              color: C.white,
              size: 36,
              font: FONT,
            }),
          ],
        }),
        new Paragraph({
          spacing: { before: 0, after: 0 },
          children: [
            new TextRun({
              text: `Prepared for ${cert.clientName}`,
              color: 'CBD5E1',
              size: 19,
              font: FONT,
            }),
          ],
        }),
      ],
    }),
  ];

  if (clientLogo) {
    mastheadCells.push(
      new TableCell({
        width: { size: 18, type: WidthType.PERCENTAGE },
        borders: NO_BORDERS,
        verticalAlign: VerticalAlign.CENTER,
        shading: { type: ShadingType.CLEAR, color: 'auto', fill: C.navy },
        margins: { top: 180, bottom: 180, left: 100, right: 100 },
        children: [
          new Table({
            alignment: AlignmentType.CENTER,
            width: { size: 94, type: WidthType.PERCENTAGE },
            borders: NO_BORDERS,
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    shading: { type: ShadingType.CLEAR, color: 'auto', fill: C.white },
                    margins: { top: 80, bottom: 80, left: 80, right: 80 },
                    borders: NO_BORDERS,
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        spacing: { before: 0, after: 0 },
                        children: [
                          new ImageRun({
                            data: clientLogo.buffer,
                            transformation: { width: clientLogo.width, height: clientLogo.height },
                            type: 'png',
                          }),
                        ],
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      })
    );
  }

  mastheadCells.push(
    new TableCell({
      width: { size: clientLogo ? 32 : 34, type: WidthType.PERCENTAGE },
      borders: NO_BORDERS,
      verticalAlign: VerticalAlign.CENTER,
      shading: { type: ShadingType.CLEAR, color: 'auto', fill: C.navy },
      margins: { top: 240, bottom: 240, left: 180, right: 220 },
      children: [
        new Paragraph({
          alignment: AlignmentType.RIGHT,
          spacing: { before: 0, after: 20 },
          children: [
            new TextRun({ text: 'CREDENTIAL SERIAL', color: '94A3B8', size: 13, bold: true, font: MONO }),
          ],
        }),
        new Paragraph({
          alignment: AlignmentType.RIGHT,
          spacing: { before: 0, after: 55 },
          children: [
            new TextRun({ text: cert.certificateId, color: C.white, size: 22, bold: true, font: MONO }),
          ],
        }),
        new Paragraph({
          alignment: AlignmentType.RIGHT,
          spacing: { before: 0, after: 0 },
          children: [
            new TextRun({ text: `● ${cert.tier.toUpperCase()}`, color: '6EE7B7', size: 14, bold: true, font: MONO }),
          ],
        }),
      ],
    })
  );

  const masthead = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: NO_BORDER,
      left: NO_BORDER,
      right: NO_BORDER,
      bottom: { style: BorderStyle.SINGLE, size: 28, color: C.blue },
      insideHorizontal: NO_BORDER,
      insideVertical: NO_BORDER,
    },
    rows: [new TableRow({ children: mastheadCells })],
  });

  const execSummary = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 4, color: C.borderLight },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: C.borderLight },
      right: { style: BorderStyle.SINGLE, size: 4, color: C.borderLight },
      left: { style: BorderStyle.SINGLE, size: 24, color: C.blue },
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            shading: { type: ShadingType.CLEAR, color: 'auto', fill: C.lightBg },
            margins: { top: 150, bottom: 150, left: 190, right: 190 },
            children: [
              new Paragraph({
                spacing: { before: 0, after: 45 },
                children: [
                  new TextRun({ text: 'EXECUTIVE SUMMARY', bold: true, color: C.blue, size: 15, font: MONO }),
                ],
              }),
              new Paragraph({
                spacing: { before: 0, after: 0, line: 270 },
                children: [
                  new TextRun({ text: `Choosing `, color: C.slate, size: 19, font: FONT }),
                  new TextRun({ text: cert.clientName, bold: true, color: C.navy, size: 19, font: FONT }),
                  new TextRun({
                    text: ` provides your organization with verifiable, technology-backed operational governance across ${cert.industry.toLowerCase()}. Every deployed capability listed below operates on TechSeed’s verified digital platform — delivering transparent shift capture, structured management approval controls, and audit-ready records with no extra administrative burden for your team.`,
                    color: C.slate,
                    size: 19,
                    font: FONT,
                  }),
                ],
              }),
              ...(cert.customNote
                ? [
                    new Paragraph({
                      spacing: { before: 70, after: 0 },
                      children: [
                        new TextRun({ text: 'Scope Note: ', bold: true, color: C.navy, size: 16, font: FONT }),
                        new TextRun({ text: cert.customNote, color: C.muted, size: 16, font: MONO }),
                      ],
                    }),
                  ]
                : []),
            ],
          }),
        ],
      }),
    ],
  });

  const activeRows: TableRow[] = [
    new TableRow({
      children: [
        new TableCell({
          columnSpan: 2,
          shading: { type: ShadingType.CLEAR, color: 'auto', fill: C.navy },
          margins: { top: 75, bottom: 75, left: 140, right: 140 },
          borders: {
            top: { style: BorderStyle.SINGLE, size: 4, color: C.navy },
            bottom: { style: BorderStyle.SINGLE, size: 4, color: C.navy },
            left: { style: BorderStyle.SINGLE, size: 4, color: C.navy },
            right: { style: BorderStyle.SINGLE, size: 4, color: C.navy },
          },
          children: [
            new Paragraph({
              spacing: { before: 0, after: 0 },
              children: [
                new TextRun({
                  text: '✓  ACTIVE & VERIFIED OPERATIONAL SAFEGUARDS',
                  bold: true,
                  color: C.white,
                  size: 16,
                  font: MONO,
                }),
                new TextRun({
                  text: `   (${active.length} Deployed Capability${active.length === 1 ? '' : 'ies'})`,
                  bold: true,
                  color: '6EE7B7',
                  size: 15,
                  font: MONO,
                }),
              ],
            }),
          ],
        }),
      ],
    }),
  ];

  for (let i = 0; i < active.length; i += 2) {
    activeRows.push(
      new TableRow({
        children: [
          activeSafeguardCell(active[i], dense),
          i + 1 < active.length
            ? activeSafeguardCell(active[i + 1], dense)
            : new TableCell({
                width: { size: 50, type: WidthType.PERCENTAGE },
                shading: { type: ShadingType.CLEAR, color: 'auto', fill: C.lightBg },
                borders: NO_BORDERS,
                children: [new Paragraph({ text: '' })],
              }),
        ],
      })
    );
  }

  const activeSafeguardsTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: activeRows,
  });

  const qrVerifyStrip = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 6, color: C.borderMid },
      bottom: { style: BorderStyle.SINGLE, size: 6, color: C.borderMid },
      left: { style: BorderStyle.SINGLE, size: 6, color: C.borderMid },
      right: { style: BorderStyle.SINGLE, size: 6, color: C.borderMid },
      insideHorizontal: NO_BORDER,
      insideVertical: NO_BORDER,
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 18, type: WidthType.PERCENTAGE },
            shading: { type: ShadingType.CLEAR, color: 'auto', fill: C.white },
            margins: { top: 80, bottom: 80, left: 80, right: 60 },
            borders: NO_BORDERS,
            verticalAlign: VerticalAlign.CENTER,
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 0 },
                children: [
                  new ImageRun({ data: qrPng, transformation: { width: 72, height: 72 }, type: 'png' }),
                ],
              }),
            ],
          }),
          new TableCell({
            width: { size: 52, type: WidthType.PERCENTAGE },
            shading: { type: ShadingType.CLEAR, color: 'auto', fill: C.lightBg },
            margins: { top: 90, bottom: 90, left: 110, right: 110 },
            borders: NO_BORDERS,
            verticalAlign: VerticalAlign.CENTER,
            children: [
              new Paragraph({
                spacing: { before: 0, after: 20 },
                children: [
                  new TextRun({ text: 'LIVE CREDENTIAL VERIFICATION', bold: true, color: C.blue, size: 14, font: MONO }),
                ],
              }),
              new Paragraph({
                spacing: { before: 0, after: 28, line: 210 },
                children: [
                  new TextRun({
                    text: 'Scan the QR code to confirm this provider’s real-time verification status, active module scope, and renewal validity directly on TechSeed Lanka’s registry.',
                    color: C.slate,
                    size: 15,
                    font: FONT,
                  }),
                ],
              }),
              new Paragraph({
                spacing: { before: 0, after: 0 },
                children: [
                  new TextRun({ text: shortVerifyUrl, bold: true, color: C.navy, size: 14, font: MONO }),
                ],
              }),
            ],
          }),
          new TableCell({
            width: { size: 30, type: WidthType.PERCENTAGE },
            shading: { type: ShadingType.CLEAR, color: 'auto', fill: C.lightBg },
            margins: { top: 90, bottom: 90, left: 100, right: 120 },
            borders: {
              top: NO_BORDER,
              bottom: NO_BORDER,
              left: { style: BorderStyle.SINGLE, size: 4, color: C.borderLight },
              right: NO_BORDER,
            },
            verticalAlign: VerticalAlign.CENTER,
            children: [
              new Paragraph({
                spacing: { before: 0, after: 14 },
                children: [new TextRun({ text: 'ISSUED DATE', color: C.muted, size: 12, bold: true, font: MONO })],
              }),
              new Paragraph({
                spacing: { before: 0, after: 55 },
                children: [new TextRun({ text: cert.issuedDate, color: C.navy, size: 18, bold: true, font: MONO })],
              }),
              new Paragraph({
                spacing: { before: 0, after: 14 },
                children: [new TextRun({ text: 'VALID THROUGH', color: C.muted, size: 12, bold: true, font: MONO })],
              }),
              new Paragraph({
                spacing: { before: 0, after: 0 },
                children: [new TextRun({ text: cert.validUntil, color: C.navy, size: 18, bold: true, font: MONO })],
              }),
            ],
          }),
        ],
      }),
    ],
  });

  // ---------- PAGE 2: Accountability Workflow & Enlarged Comparison ----------
  const page2Children: (Paragraph | Table)[] = [
    new Paragraph({ children: [new PageBreak()] }),
    miniPageHeader('PAGE 02  ·  OPERATIONAL ACCOUNTABILITY & ADVANTAGE', cert.certificateId),
    new Paragraph({ spacing: { before: 150, after: 60 }, text: '' }),
    new Paragraph({
      spacing: { before: 0, after: 45 },
      children: [
        new TextRun({
          text: 'How Verified Operational Control Works',
          bold: true,
          color: C.navy,
          size: 30,
          font: FONT,
        }),
      ],
    }),
    new Paragraph({
      spacing: { before: 0, after: 150, line: 250 },
      children: [
        new TextRun({
          text: 'Rather than relying on handwritten registers reviewed weeks after the fact, every shift and inspection flows through a four-stage digital control loop designed to catch exceptions in real time.',
          color: C.slate,
          size: 18,
          font: FONT,
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 200 },
      children: [
        new ImageRun({
          data: workflowPng,
          transformation: { width: 520, height: 122 },
          type: 'png',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 60, after: 180 },
      children: [
        new ImageRun({
          data: comparisonPng,
          transformation: { width: 520, height: 291 },
          type: 'png',
        }),
      ],
    }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: {
        top: { style: BorderStyle.SINGLE, size: 4, color: C.borderLight },
        bottom: { style: BorderStyle.SINGLE, size: 4, color: C.borderLight },
        right: { style: BorderStyle.SINGLE, size: 4, color: C.borderLight },
        left: { style: BorderStyle.SINGLE, size: 22, color: C.emeraldBar },
      },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'ECFDF5' },
              margins: { top: 120, bottom: 120, left: 170, right: 170 },
              children: [
                new Paragraph({
                  spacing: { before: 0, after: 0, line: 250 },
                  children: [
                    new TextRun({
                      text: 'Client Outcome: ',
                      bold: true,
                      color: C.emerald,
                      size: 18,
                      font: FONT,
                    }),
                    new TextRun({
                      text: 'Verified presence at every contracted post, stronger deterrence, fewer missed checks, rapid relief deployment on shift exceptions, and transparent monthly billing backed by approved digital records.',
                      color: C.navy,
                      size: 18,
                      font: FONT,
                    }),
                  ],
                }),
              ],
            }),
          ],
        }),
      ],
    }),
  ];

  // ---------- PAGE 3: Command Dashboard, Upcoming Roadmap & TechSeed Credentials ----------
  const page3Children: (Paragraph | Table)[] = [
    new Paragraph({ children: [new PageBreak()] }),
    miniPageHeader('PAGE 03  ·  PLATFORM VISIBILITY, ROADMAP & CREDENTIALS', cert.certificateId),
    new Paragraph({ spacing: { before: 140, after: 50 }, text: '' }),
    new Paragraph({
      spacing: { before: 0, after: 40 },
      children: [
        new TextRun({
          text: 'Centralized Head Office Visibility',
          bold: true,
          color: C.navy,
          size: 30,
          font: FONT,
        }),
      ],
    }),
    new Paragraph({
      spacing: { before: 0, after: 120, line: 245 },
      children: [
        new TextRun({
          text: `Operations managers at ${cert.clientName} monitor real-time attendance status, site coverage compliance, and approval exceptions through TechSeed’s centralized command dashboard.`,
          color: C.slate,
          size: 18,
          font: FONT,
        }),
      ],
    }),
  ];

  if (dashboardImg) {
    page3Children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: {
          top: { style: BorderStyle.SINGLE, size: 8, color: C.navy },
          bottom: { style: BorderStyle.SINGLE, size: 8, color: C.navy },
          left: { style: BorderStyle.SINGLE, size: 8, color: C.navy },
          right: { style: BorderStyle.SINGLE, size: 8, color: C.navy },
        },
        rows: [
          new TableRow({
            children: [
              new TableCell({
                shading: { type: ShadingType.CLEAR, color: 'auto', fill: C.white },
                margins: { top: 45, bottom: 45, left: 45, right: 45 },
                children: [
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { before: 0, after: 0 },
                    children: [
                      new ImageRun({
                        data: dashboardImg.buffer,
                        transformation: { width: dashboardImg.width, height: dashboardImg.height },
                        type: 'png',
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
          new TableRow({
            children: [
              new TableCell({
                shading: { type: ShadingType.CLEAR, color: 'auto', fill: C.lightBg },
                margins: { top: 55, bottom: 55, left: 120, right: 120 },
                children: [
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { before: 0, after: 0 },
                    children: [
                      new TextRun({
                        text: 'TechSeed WorkForce Live Command View — Real-time attendance tracking, shift coverage alerts, and executive oversight.',
                        italics: true,
                        color: C.muted,
                        size: 14,
                        font: FONT,
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      })
    );
  }

  page3Children.push(new Paragraph({ spacing: { before: 150, after: 0 }, text: '' }));

  // Upcoming Roadmap Banner OR Full-Spectrum Banner
  if (upcoming.length > 0) {
    const upRows: TableRow[] = [
      new TableRow({
        children: [
          new TableCell({
            columnSpan: 2,
            shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'FEF3C7' },
            margins: { top: 100, bottom: 85, left: 160, right: 160 },
            borders: {
              top: NO_BORDER,
              bottom: { style: BorderStyle.SINGLE, size: 6, color: C.amberLight },
              left: NO_BORDER,
              right: NO_BORDER,
            },
            children: [
              new Paragraph({
                spacing: { before: 0, after: 20 },
                children: [
                  new TextRun({
                    text: '★  UPCOMING DIGITAL ENHANCEMENT  ·  COMING SOON (PHASED ROLLOUT)',
                    bold: true,
                    color: C.amberText,
                    size: 15,
                    font: MONO,
                  }),
                ],
              }),
              new Paragraph({
                spacing: { before: 0, after: 0 },
                children: [
                  new TextRun({
                    text: 'The capabilities listed below are scheduled for future activation and are NOT currently live. They are shared for transparency on the provider’s digital modernization roadmap.',
                    color: C.amberBody,
                    size: 15,
                    font: FONT,
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ];

    for (let i = 0; i < upcoming.length; i += 2) {
      const a = upcoming[i];
      const b = upcoming[i + 1];
      upRows.push(
        new TableRow({
          children: [
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              shading: { type: ShadingType.CLEAR, color: 'auto', fill: C.amberBg },
              margins: { top: 80, bottom: 80, left: 150, right: 110 },
              borders: NO_BORDERS,
              children: [
                new Paragraph({
                  spacing: { before: 0, after: 20 },
                  children: [
                    new TextRun({ text: '◷ ', bold: true, color: C.amberBorder, size: 17, font: FONT }),
                    new TextRun({ text: a.name, bold: true, color: C.amberBody, size: 17, font: FONT }),
                  ],
                }),
                new Paragraph({
                  spacing: { before: 0, after: 0, line: 190 },
                  children: [
                    new TextRun({ text: `${a.desc} `, color: C.amberText, size: 14, font: FONT }),
                    new TextRun({ text: `[${a.tag}]`, color: C.amberBorder, size: 12, bold: true, font: MONO }),
                  ],
                }),
              ],
            }),
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              shading: { type: ShadingType.CLEAR, color: 'auto', fill: C.amberBg },
              margins: { top: 80, bottom: 80, left: 110, right: 150 },
              borders: NO_BORDERS,
              children: b
                ? [
                    new Paragraph({
                      spacing: { before: 0, after: 20 },
                      children: [
                        new TextRun({ text: '◷ ', bold: true, color: C.amberBorder, size: 17, font: FONT }),
                        new TextRun({ text: b.name, bold: true, color: C.amberBody, size: 17, font: FONT }),
                      ],
                    }),
                    new Paragraph({
                      spacing: { before: 0, after: 0, line: 190 },
                      children: [
                        new TextRun({ text: `${b.desc} `, color: C.amberText, size: 14, font: FONT }),
                        new TextRun({ text: `[${b.tag}]`, color: C.amberBorder, size: 12, bold: true, font: MONO }),
                      ],
                    }),
                  ]
                : [new Paragraph({ text: '' })],
            }),
          ],
        })
      );
    }

    page3Children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: {
          top: { style: BorderStyle.SINGLE, size: 6, color: C.amberLight },
          bottom: { style: BorderStyle.SINGLE, size: 6, color: C.amberLight },
          left: { style: BorderStyle.SINGLE, size: 24, color: C.amberBorder },
          right: { style: BorderStyle.SINGLE, size: 6, color: C.amberLight },
          insideHorizontal: NO_BORDER,
          insideVertical: NO_BORDER,
        },
        rows: upRows,
      })
    );
  } else {
    page3Children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: {
          top: { style: BorderStyle.SINGLE, size: 6, color: 'BFDBFE' },
          bottom: { style: BorderStyle.SINGLE, size: 6, color: 'BFDBFE' },
          left: { style: BorderStyle.SINGLE, size: 24, color: C.blue },
          right: { style: BorderStyle.SINGLE, size: 6, color: 'BFDBFE' },
        },
        rows: [
          new TableRow({
            children: [
              new TableCell({
                shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'EFF6FF' },
                margins: { top: 130, bottom: 130, left: 170, right: 170 },
                children: [
                  new Paragraph({
                    spacing: { before: 0, after: 35 },
                    children: [
                      new TextRun({
                        text: '✓  FULL DEPLOYED SCOPE — CONTINUOUS AUDIT READINESS',
                        bold: true,
                        color: C.blue,
                        size: 16,
                        font: MONO,
                      }),
                    ],
                  }),
                  new Paragraph({
                    spacing: { before: 0, after: 0, line: 240 },
                    children: [
                      new TextRun({
                        text: `${cert.clientName} has activated all modules included in its assigned TechSeed Verified scope, establishing unified digital oversight from field operations through head-office approvals and statutory compliance reporting.`,
                        color: C.navy,
                        size: 17,
                        font: FONT,
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      })
    );
  }

  page3Children.push(new Paragraph({ spacing: { before: 120, after: 0 }, text: '' }));

  // Compact Security & Regulatory Alignment Strip
  page3Children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: {
        top: { style: BorderStyle.SINGLE, size: 6, color: C.borderMid },
        bottom: { style: BorderStyle.SINGLE, size: 6, color: C.borderMid },
        left: { style: BorderStyle.SINGLE, size: 6, color: C.borderMid },
        right: { style: BorderStyle.SINGLE, size: 6, color: C.borderMid },
        insideHorizontal: NO_BORDER,
        insideVertical: { style: BorderStyle.SINGLE, size: 4, color: C.borderLight },
      },
      rows: [
        new TableRow({
          children: [
            ['PDPA-ALIGNED', 'SL Act No. 9 of 2022'],
            ['ENCRYPTED & RBAC', 'TLS + Role Scoping'],
            ['IMMUTABLE AUDITS', 'User + Timestamp Logs'],
            ['ISOLATED DATA', 'Client-Owned + Backups'],
          ].map(
            ([title, sub]) =>
              new TableCell({
                width: { size: 25, type: WidthType.PERCENTAGE },
                shading: { type: ShadingType.CLEAR, color: 'auto', fill: C.lightBg },
                margins: { top: 65, bottom: 65, left: 90, right: 90 },
                verticalAlign: VerticalAlign.CENTER,
                children: [
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { before: 0, after: 14 },
                    children: [
                      new TextRun({ text: title, bold: true, color: C.navy, size: 13, font: MONO }),
                    ],
                  }),
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { before: 0, after: 0 },
                    children: [
                      new TextRun({ text: sub, color: C.muted, size: 12, font: FONT }),
                    ],
                  }),
                ],
              })
          ),
        }),
      ],
    })
  );

  page3Children.push(new Paragraph({ spacing: { before: 120, after: 0 }, text: '' }));

  // TechSeed Lanka Credentials Footer Card
  page3Children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: NO_BORDERS,
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: 65, type: WidthType.PERCENTAGE },
              shading: { type: ShadingType.CLEAR, color: 'auto', fill: C.navy },
              margins: { top: 160, bottom: 160, left: 190, right: 160 },
              borders: NO_BORDERS,
              verticalAlign: VerticalAlign.CENTER,
              children: [
                new Paragraph({
                  spacing: { before: 0, after: 35 },
                  children: [
                    new ImageRun({ data: whiteLogoPng, transformation: { width: 34, height: 17 }, type: 'png' }),
                    new TextRun({ text: '   ', size: 14 }),
                    new TextRun({ text: 'ABOUT THE TECHNOLOGY PARTNER', bold: true, color: '93C5FD', size: 13, font: MONO }),
                  ],
                }),
                new Paragraph({
                  spacing: { before: 0, after: 18 },
                  children: [
                    new TextRun({ text: COMPANY_LEGAL_NAME, bold: true, color: C.white, size: 24, font: FONT }),
                  ],
                }),
                new Paragraph({
                  spacing: { before: 0, after: 45 },
                  children: [
                    new TextRun({ text: `Company Reg. No: ${COMPANY_REG_NO}  ·  Sri Lanka`, color: '94A3B8', size: 13, font: MONO }),
                  ],
                }),
                new Paragraph({
                  spacing: { before: 0, after: 55, line: 220 },
                  children: [
                    new TextRun({
                      text: 'Engineering custom software and enterprise workforce, payroll, patrol, and inventory platforms for Sri Lankan SMEs and enterprises since 2015.',
                      color: 'CBD5E1',
                      size: 16,
                      font: FONT,
                    }),
                  ],
                }),
                new Paragraph({
                  spacing: { before: 0, after: 0 },
                  children: [
                    new TextRun({
                      text: '11+ Years Experience   ·   70+ Projects Delivered   ·   50+ Client Organizations',
                      bold: true,
                      color: '6EE7B7',
                      size: 14,
                      font: MONO,
                    }),
                  ],
                }),
              ],
            }),
            new TableCell({
              width: { size: 35, type: WidthType.PERCENTAGE },
              shading: { type: ShadingType.CLEAR, color: 'auto', fill: C.navyMid },
              margins: { top: 160, bottom: 160, left: 150, right: 150 },
              borders: {
                top: NO_BORDER,
                bottom: NO_BORDER,
                right: NO_BORDER,
                left: { style: BorderStyle.SINGLE, size: 12, color: C.blue },
              },
              verticalAlign: VerticalAlign.CENTER,
              children: [
                new Paragraph({
                  spacing: { before: 0, after: 20 },
                  children: [new TextRun({ text: 'VERIFY ONLINE', bold: true, color: '93C5FD', size: 12, font: MONO })],
                }),
                new Paragraph({
                  spacing: { before: 0, after: 55 },
                  children: [new TextRun({ text: shortVerifyUrl, bold: true, color: C.white, size: 13, font: MONO })],
                }),
                new Paragraph({
                  spacing: { before: 0, after: 18 },
                  children: [new TextRun({ text: 'hello@techseed.lk', color: 'CBD5E1', size: 15, font: FONT })],
                }),
                new Paragraph({
                  spacing: { before: 0, after: 18 },
                  children: [new TextRun({ text: '+94 77 240 51 77', color: 'CBD5E1', size: 15, font: MONO })],
                }),
                new Paragraph({
                  spacing: { before: 0, after: 0 },
                  children: [new TextRun({ text: 'https://techseed.lk', color: '93C5FD', size: 15, font: FONT })],
                }),
              ],
            }),
          ],
        }),
      ],
    })
  );

  page3Children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 120, after: 0, line: 180 },
      children: [
        new TextRun({ text: 'Attestation Scope Notice: ', bold: true, color: C.muted, size: 13, font: FONT }),
        new TextRun({
          text: cert.signatoryName.trim()
          ? `Issued under credential ${cert.certificateId} (${cert.issuedDate} to ${cert.validUntil}) by ${cert.signatoryName.trim()} (${cert.signatoryTitle}), ${COMPANY_LEGAL_NAME} (Reg. No: ${COMPANY_REG_NO}). TechSeed Lanka verifies active software licensing and digital operational capability as of inspection time and does not certify physical guarding performance, statutory personnel licensing, or assume third-party service liability.`
          : `Issued electronically under credential ${cert.certificateId} (${cert.issuedDate} to ${cert.validUntil}) by ${COMPANY_LEGAL_NAME} (Reg. No: ${COMPANY_REG_NO}). TechSeed Lanka verifies active software licensing and digital operational capability as of inspection time and does not certify physical guarding performance, statutory personnel licensing, or assume third-party service liability.`,
          color: C.muted,
          size: 13,
          font: FONT,
        }),
      ],
    })
  );

  const doc = new Document({
    creator: 'TechSeed Lanka (Pvt) Ltd',
    title: `Technology Assurance Proposal Pack — ${cert.clientName}`,
    description: `TechSeed Verified 3-page proposal addendum (${cert.certificateId})`,
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 }, // A4 Portrait
            margin: { top: 520, bottom: 480, left: 600, right: 600 },
          },
        },
        children: [
          masthead,
          new Paragraph({ spacing: { before: 180, after: 0 }, text: '' }),
          execSummary,
          new Paragraph({ spacing: { before: 180, after: 0 }, text: '' }),
          activeSafeguardsTable,
          new Paragraph({ spacing: { before: 190, after: 0 }, text: '' }),
          qrVerifyStrip,
          ...page2Children,
          ...page3Children,
        ],
      },
    ],
  });

  return Packer.toBuffer(doc);
}
