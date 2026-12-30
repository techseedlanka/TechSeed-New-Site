import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import QRCode from 'qrcode';
import sharp from 'sharp';
import {
  AlignmentType,
  BorderStyle,
  Document,
  HeightRule,
  ImageRun,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from 'docx';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../..');

const CERTS_DIR = path.join(REPO_ROOT, 'website', 'src', 'content', 'certificates');
const CATALOG_PATH = path.join(REPO_ROOT, 'website', 'src', 'data', 'certificateCapabilities.json');
const LOGO_SVG_PATH = path.join(REPO_ROOT, 'website', 'src', 'assets', 'techseed_newLogo_W.svg');
const CLIENT_LOGOS_DIR = path.join(__dirname, 'logos');
const OUTPUT_DIR = path.join(REPO_ROOT, 'client_docs', 'certificates');

const COLORS = {
  navy: '0F172A',
  blue: '1D4ED8',
  slate: '334155',
  muted: '64748B',
  borderLight: 'E2E8F0',
  borderMid: 'CBD5E1',
  surfaceLight: 'F8FAFC',
  surfaceTag: 'EFF6FF',
  borderTag: 'BFDBFE',
  emeraldBg: 'ECFDF5',
  emeraldText: '047857',
  amberBg: 'FFFBEB',
  amberBorder: 'D97706',
  amberLightBorder: 'FCD34D',
  amberText: '92400E',
  amberBody: '78350F',
  white: 'FFFFFF',
};

const FONT = 'Calibri';
const MONO_FONT = 'Consolas';

const NO_BORDER = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
const NO_BORDERS = {
  top: NO_BORDER,
  bottom: NO_BORDER,
  left: NO_BORDER,
  right: NO_BORDER,
  insideHorizontal: NO_BORDER,
  insideVertical: NO_BORDER,
};

function sanitizeSlug(name) {
  return String(name)
    .replace(/\(pvt\)\s*ltd/gi, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
}

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

async function buildTechSeedLogoPng() {
  const rawSvg = await fs.readFile(LOGO_SVG_PATH, 'utf8');
  const navySvg = rawSvg.replace(/#fff/gi, '#0F172A').replace(/fill:\s*white/gi, 'fill:#0F172A');
  return sharp(Buffer.from(navySvg)).resize({ width: 320 }).png().toBuffer();
}

async function buildSealBadgePng(year) {
  const safeYear = escapeXml(year || '2026');
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="520" height="128" viewBox="0 0 520 128">
      <rect x="4" y="4" width="512" height="120" rx="60" fill="#F8FAFC" stroke="#0F172A" stroke-width="5"/>
      <circle cx="66" cy="64" r="44" fill="#0F172A" stroke="#1D4ED8" stroke-width="5"/>
      <path d="M66 36l20 10v17c0 14-9 25-20 29-11-4-20-15-20-29V46l20-10z" fill="none" stroke="#FFFFFF" stroke-width="5" stroke-linejoin="round"/>
      <path d="M56 64l7 7 14-14" fill="none" stroke="#34D399" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
      <text x="130" y="57" font-family="Arial, Helvetica, sans-serif" font-size="29" font-weight="800" fill="#0F172A" letter-spacing="2.2">TECHSEED VERIFIED</text>
      <text x="131" y="88" font-family="Consolas, Menlo, monospace" font-size="22" font-weight="700" fill="#1D4ED8" letter-spacing="2.4">CREDENTIAL · ${safeYear}</text>
    </svg>
  `;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

async function loadOptionalClientLogo(certId) {
  const exts = ['.png', '.jpg', '.jpeg', '.webp'];
  for (const ext of exts) {
    const candidate = path.join(CLIENT_LOGOS_DIR, `${certId}${ext}`);
    try {
      const buf = await fs.readFile(candidate);
      const img = sharp(buf);
      const meta = await img.metadata();
      const maxH = 38;
      const maxW = 110;
      const w = meta.width || 100;
      const h = meta.height || 40;
      const ratio = Math.min(maxW / w, maxH / h, 1);
      const displayW = Math.max(16, Math.round(w * ratio));
      const displayH = Math.max(16, Math.round(h * ratio));
      const pngBuffer = await img
        .resize({ width: displayW * 4, height: displayH * 4, fit: 'inside' })
        .png()
        .toBuffer();
      return { buffer: pngBuffer, width: displayW, height: displayH };
    } catch {
      // Try next extension
    }
  }
  return null;
}

async function buildQrPng(url) {
  return QRCode.toBuffer(url, {
    type: 'png',
    width: 440,
    margin: 1,
    errorCorrectionLevel: 'Q',
    color: {
      dark: '#0F172A',
      light: '#FFFFFF',
    },
  });
}

function buildCapabilityCardCell(cap, isDense) {
  const padTop = isDense ? 65 : 90;
  const padBottom = isDense ? 65 : 90;
  const titleSize = isDense ? 16 : 17;
  const tagSize = isDense ? 12 : 13;
  const descSize = isDense ? 13 : 14;

  return new TableCell({
    width: { size: 50, type: WidthType.PERCENTAGE },
    shading: { type: ShadingType.CLEAR, color: 'auto', fill: COLORS.white },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 4, color: COLORS.borderLight },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: COLORS.borderLight },
      left: { style: BorderStyle.SINGLE, size: 12, color: '10B981' },
      right: { style: BorderStyle.SINGLE, size: 4, color: COLORS.borderLight },
    },
    margins: { top: padTop, bottom: padBottom, left: 125, right: 110 },
    verticalAlign: VerticalAlign.TOP,
    children: [
      new Paragraph({
        spacing: { before: 0, after: 28, line: 210 },
        children: [
          new TextRun({ text: '✓ ', bold: true, color: COLORS.emeraldText, size: titleSize, font: FONT }),
          new TextRun({ text: cap.name, bold: true, color: COLORS.navy, size: titleSize, font: FONT }),
          new TextRun({ text: '  ', size: tagSize, font: FONT }),
          new TextRun({
            text: `[${cap.tag}]`,
            bold: true,
            color: COLORS.blue,
            size: tagSize,
            font: MONO_FONT,
          }),
        ],
      }),
      new Paragraph({
        spacing: { before: 0, after: 0, line: isDense ? 185 : 200 },
        children: [
          new TextRun({ text: cap.desc, color: COLORS.slate, size: descSize, font: FONT }),
        ],
      }),
    ],
  });
}

function buildEmptyCapabilityCell() {
  return new TableCell({
    width: { size: 50, type: WidthType.PERCENTAGE },
    borders: NO_BORDERS,
    shading: { type: ShadingType.CLEAR, color: 'auto', fill: COLORS.surfaceLight },
    children: [new Paragraph({ spacing: { before: 0, after: 0 }, text: '' })],
  });
}

function resolveCapabilities(cert, catalog) {
  const active = [];
  const upcoming = [];
  for (const item of catalog) {
    const state = cert.capabilities?.[item.id] ?? 'excluded';
    if (state === 'active') active.push({ name: item.name, tag: item.tag, desc: item.desc });
    else if (state === 'upcoming') upcoming.push({ name: item.name, tag: item.tag, desc: item.desc });
  }
  for (const custom of cert.customCapabilities ?? []) {
    const entry = {
      name: custom.name,
      tag: custom.tag || 'Custom',
      desc: custom.desc || '',
    };
    if (custom.status === 'upcoming') upcoming.push(entry);
    else active.push(entry);
  }
  return { active, upcoming };
}

async function generateCertificate(certFilePath, catalog, sharedAssets) {
  const cert = JSON.parse(await fs.readFile(certFilePath, 'utf8'));
  const certId = String(cert.certificateId).trim();
  const clientName = String(cert.clientName).trim();
  const industry = String(cert.industry || 'Security & Guarding Services').trim();
  const tier = String(cert.tier || 'Operations Verified').trim();
  const issuedDate = String(cert.issuedDate || '').trim();
  const validUntil = String(cert.validUntil || '').trim();
  const year = (issuedDate || '2026').slice(0, 4);
  const sigName = String(cert.signatoryName || 'Authorized Signatory').trim();
  const sigTitle = String(cert.signatoryTitle || 'Director — TechSeed Lanka (Pvt) Ltd').trim();
  const customNote = cert.customNote ? String(cert.customNote).trim() : '';

  const verifyUrl = `https://techseed.lk/verify/${certId}`;
  const shortVerifyUrl = `techseed.lk/verify/${certId}`;

  const { active, upcoming } = resolveCapabilities(cert, catalog);
  const isDense = active.length >= 8 || (active.length >= 6 && upcoming.length >= 3);

  const [sealPng, qrPng, clientLogo] = await Promise.all([
    buildSealBadgePng(year),
    buildQrPng(verifyUrl),
    loadOptionalClientLogo(certId),
  ]);

  // Build header brand children
  const leftHeaderChildren = [
    new Paragraph({
      spacing: { before: 0, after: 0 },
      children: [
        new ImageRun({
          data: sharedAssets.techSeedLogo,
          transformation: { width: 52, height: 27 },
          type: 'png',
        }),
        new TextRun({ text: '   ', size: 16 }),
        new TextRun({
          text: 'TechSeed Lanka',
          bold: true,
          color: COLORS.navy,
          size: 30,
          font: FONT,
        }),
      ],
    }),
    new Paragraph({
      spacing: { before: 20, after: 0 },
      children: [
        new TextRun({
          text: 'DIGITAL WORKFORCE & ENTERPRISE SYSTEMS',
          color: COLORS.muted,
          size: 13,
          bold: true,
          font: FONT,
        }),
      ],
    }),
  ];

  const headerCells = [
    new TableCell({
      width: { size: clientLogo ? 46 : 58, type: WidthType.PERCENTAGE },
      borders: NO_BORDERS,
      verticalAlign: VerticalAlign.CENTER,
      children: leftHeaderChildren,
    }),
  ];

  if (clientLogo) {
    headerCells.push(
      new TableCell({
        width: { size: 18, type: WidthType.PERCENTAGE },
        borders: {
          top: NO_BORDER,
          bottom: NO_BORDER,
          left: { style: BorderStyle.SINGLE, size: 4, color: COLORS.borderLight },
          right: NO_BORDER,
        },
        margins: { left: 100, right: 60 },
        verticalAlign: VerticalAlign.CENTER,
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
      })
    );
  }

  headerCells.push(
    new TableCell({
      width: { size: clientLogo ? 36 : 42, type: WidthType.PERCENTAGE },
      borders: NO_BORDERS,
      verticalAlign: VerticalAlign.CENTER,
      children: [
        new Paragraph({
          alignment: AlignmentType.RIGHT,
          spacing: { before: 0, after: 0 },
          children: [
            new ImageRun({
              data: sealPng,
              transformation: { width: 170, height: 42 },
              type: 'png',
            }),
          ],
        }),
      ],
    })
  );

  const headerTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: NO_BORDER,
      left: NO_BORDER,
      right: NO_BORDER,
      bottom: { style: BorderStyle.SINGLE, size: 8, color: COLORS.borderLight },
      insideHorizontal: NO_BORDER,
      insideVertical: NO_BORDER,
    },
    rows: [
      new TableRow({
        children: headerCells,
      }),
    ],
  });

  // Hero / Recipient section
  const heroParagraphs = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: isDense ? 190 : 280, after: 70 },
      children: [
        new TextRun({
          text: 'OFFICIAL TECHNOLOGY VERIFICATION CREDENTIAL',
          bold: true,
          color: COLORS.blue,
          size: 15,
          font: MONO_FONT,
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 50, line: isDense ? 460 : 520 },
      children: [
        new TextRun({
          text: 'Certificate of Digital\nWorkforce Operations',
          bold: true,
          color: COLORS.navy,
          size: isDense ? 42 : 48,
          font: FONT,
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 20, after: isDense ? 120 : 170 },
      children: [
        new TextRun({ text: '▬▬▬▬▬▬▬▬', color: COLORS.blue, size: 14, bold: true }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 60 },
      children: [
        new TextRun({
          text: 'THIS CERTIFIES THAT',
          color: COLORS.muted,
          size: 16,
          bold: true,
          font: FONT,
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 45 },
      children: [
        new TextRun({
          text: clientName,
          bold: true,
          color: COLORS.navy,
          size: isDense ? 34 : 38,
          font: FONT,
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 110 },
      children: [
        new TextRun({ text: industry, color: COLORS.muted, size: 17, font: FONT }),
      ],
    }),
  ];

  // Tier pill table
  const tierFill = tier === 'Full-Spectrum Verified' ? COLORS.blue : COLORS.navy;
  const tierTable = new Table({
    alignment: AlignmentType.CENTER,
    width: { size: 42, type: WidthType.PERCENTAGE },
    borders: NO_BORDERS,
    rows: [
      new TableRow({
        children: [
          new TableCell({
            shading: { type: ShadingType.CLEAR, color: 'auto', fill: tierFill },
            margins: { top: 65, bottom: 65, left: 160, right: 160 },
            borders: NO_BORDERS,
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 0 },
                children: [
                  new TextRun({ text: '●  ', color: '34D399', size: 15, font: FONT }),
                  new TextRun({
                    text: tier.toUpperCase(),
                    bold: true,
                    color: COLORS.white,
                    size: 16,
                    font: MONO_FONT,
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });

  const attestationParagraphs = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: isDense ? 110 : 150, after: customNote ? 70 : isDense ? 140 : 200, line: isDense ? 245 : 270 },
      children: [
        new TextRun({
          text:
            "has actively deployed TechSeed's verified digital workforce management platform to enforce transparent attendance capture, supervisory field accountability, multi-tier approval controls, and audit-ready operational governance across its contracted operations.",
          color: COLORS.slate,
          size: isDense ? 17 : 18,
          font: FONT,
        }),
      ],
    }),
  ];

  if (customNote) {
    attestationParagraphs.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 0, after: isDense ? 130 : 180 },
        shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'F1F5F9' },
        children: [
          new TextRun({
            text: `  ${customNote}  `,
            color: COLORS.slate,
            size: 15,
            font: MONO_FONT,
          }),
        ],
      })
    );
  }

  // Zone A: Active & Verified Capabilities (2-column grid)
  const capRows = [
    new TableRow({
      children: [
        new TableCell({
          columnSpan: 2,
          shading: { type: ShadingType.CLEAR, color: 'auto', fill: COLORS.navy },
          borders: {
            top: { style: BorderStyle.SINGLE, size: 4, color: COLORS.navy },
            bottom: { style: BorderStyle.SINGLE, size: 4, color: COLORS.navy },
            left: { style: BorderStyle.SINGLE, size: 4, color: COLORS.navy },
            right: { style: BorderStyle.SINGLE, size: 4, color: COLORS.navy },
          },
          margins: { top: 65, bottom: 65, left: 130, right: 130 },
          children: [
            new Paragraph({
              spacing: { before: 0, after: 0 },
              children: [
                new TextRun({
                  text: '✓  ACTIVE & VERIFIED CAPABILITIES',
                  bold: true,
                  color: COLORS.white,
                  size: 15,
                  font: MONO_FONT,
                }),
                new TextRun({
                  text: `     (${active.length} Module${active.length === 1 ? '' : 's'} Deployed)`,
                  bold: true,
                  color: '6EE7B7',
                  size: 14,
                  font: MONO_FONT,
                }),
              ],
            }),
          ],
        }),
      ],
    }),
  ];

  for (let i = 0; i < active.length; i += 2) {
    const left = buildCapabilityCardCell(active[i], isDense);
    const right = i + 1 < active.length ? buildCapabilityCardCell(active[i + 1], isDense) : buildEmptyCapabilityCell();
    capRows.push(new TableRow({ children: [left, right] }));
  }

  if (active.length === 0) {
    capRows.push(
      new TableRow({
        children: [
          new TableCell({
            columnSpan: 2,
            borders: {
              top: NO_BORDER,
              bottom: { style: BorderStyle.SINGLE, size: 4, color: COLORS.borderMid },
              left: { style: BorderStyle.SINGLE, size: 4, color: COLORS.borderMid },
              right: { style: BorderStyle.SINGLE, size: 4, color: COLORS.borderMid },
            },
            margins: { top: 120, bottom: 120, left: 140, right: 140 },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [new TextRun({ text: 'No active modules specified.', color: COLORS.muted, size: 16, font: FONT })],
              }),
            ],
          }),
        ],
      })
    );
  }

  const activeTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: capRows,
  });

  // Zone B: Scheduled / Upcoming Enhancements (optional)
  const zoneChildren = [activeTable];

  if (upcoming.length > 0) {
    const upcomingLines = [];
    for (let i = 0; i < upcoming.length; i += 2) {
      const a = upcoming[i];
      const b = upcoming[i + 1];
      upcomingLines.push(
        new TableRow({
          children: [
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              borders: NO_BORDERS,
              shading: { type: ShadingType.CLEAR, color: 'auto', fill: COLORS.amberBg },
              margins: { top: 28, bottom: 28, left: 80, right: 60 },
              children: [
                new Paragraph({
                  spacing: { before: 0, after: 0, line: 190 },
                  children: [
                    new TextRun({ text: '◷ ', bold: true, color: COLORS.amberBorder, size: 15, font: FONT }),
                    new TextRun({ text: a.name, bold: true, color: COLORS.amberBody, size: 15, font: FONT }),
                    new TextRun({ text: ` (${a.tag})`, color: COLORS.amberText, size: 13, font: FONT }),
                  ],
                }),
              ],
            }),
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              borders: NO_BORDERS,
              shading: { type: ShadingType.CLEAR, color: 'auto', fill: COLORS.amberBg },
              margins: { top: 28, bottom: 28, left: 60, right: 80 },
              children: b
                ? [
                    new Paragraph({
                      spacing: { before: 0, after: 0, line: 190 },
                      children: [
                        new TextRun({ text: '◷ ', bold: true, color: COLORS.amberBorder, size: 15, font: FONT }),
                        new TextRun({ text: b.name, bold: true, color: COLORS.amberBody, size: 15, font: FONT }),
                        new TextRun({ text: ` (${b.tag})`, color: COLORS.amberText, size: 13, font: FONT }),
                      ],
                    }),
                  ]
                : [new Paragraph({ spacing: { before: 0, after: 0 }, text: '' })],
            }),
          ],
        })
      );
    }

    const upcomingTable = new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: {
        top: { style: BorderStyle.SINGLE, size: 4, color: COLORS.amberLightBorder },
        bottom: { style: BorderStyle.SINGLE, size: 4, color: COLORS.amberLightBorder },
        left: { style: BorderStyle.SINGLE, size: 22, color: COLORS.amberBorder },
        right: { style: BorderStyle.SINGLE, size: 4, color: COLORS.amberLightBorder },
        insideHorizontal: NO_BORDER,
        insideVertical: NO_BORDER,
      },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              columnSpan: 2,
              shading: { type: ShadingType.CLEAR, color: 'auto', fill: COLORS.amberBg },
              borders: NO_BORDERS,
              margins: { top: 75, bottom: 30, left: 80, right: 80 },
              children: [
                new Paragraph({
                  spacing: { before: 0, after: 0 },
                  children: [
                    new TextRun({
                      text: '◷  SCHEDULED / UPCOMING ENHANCEMENTS',
                      bold: true,
                      color: COLORS.amberText,
                      size: 14,
                      font: MONO_FONT,
                    }),
                    new TextRun({
                      text: '   —   PLANNED FUTURE INTEGRATION (NOT YET ACTIVE)',
                      bold: true,
                      color: COLORS.amberBorder,
                      size: 12,
                      font: MONO_FONT,
                    }),
                  ],
                }),
              ],
            }),
          ],
        }),
        ...upcomingLines,
      ],
    });

    zoneChildren.push(new Paragraph({ spacing: { before: isDense ? 80 : 120, after: 0 }, text: '' }));
    zoneChildren.push(upcomingTable);
  }

  // Bottom Signature + Real QR Verification Table
  const qrBoxTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 6, color: COLORS.borderMid },
      bottom: { style: BorderStyle.SINGLE, size: 6, color: COLORS.borderMid },
      left: { style: BorderStyle.SINGLE, size: 6, color: COLORS.borderMid },
      right: { style: BorderStyle.SINGLE, size: 6, color: COLORS.borderMid },
      insideHorizontal: NO_BORDER,
      insideVertical: NO_BORDER,
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 36, type: WidthType.PERCENTAGE },
            shading: { type: ShadingType.CLEAR, color: 'auto', fill: COLORS.white },
            borders: NO_BORDERS,
            margins: { top: 75, bottom: 75, left: 80, right: 40 },
            verticalAlign: VerticalAlign.CENTER,
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 0 },
                children: [
                  new ImageRun({
                    data: qrPng,
                    transformation: { width: 78, height: 78 },
                    type: 'png',
                  }),
                ],
              }),
            ],
          }),
          new TableCell({
            width: { size: 64, type: WidthType.PERCENTAGE },
            shading: { type: ShadingType.CLEAR, color: 'auto', fill: COLORS.surfaceLight },
            borders: NO_BORDERS,
            margins: { top: 80, bottom: 80, left: 90, right: 90 },
            verticalAlign: VerticalAlign.CENTER,
            children: [
              new Paragraph({
                spacing: { before: 0, after: 18 },
                children: [
                  new TextRun({ text: 'CERTIFICATE ID', color: COLORS.muted, size: 12, bold: true, font: MONO_FONT }),
                ],
              }),
              new Paragraph({
                spacing: { before: 0, after: 35 },
                children: [
                  new TextRun({ text: certId, color: COLORS.navy, size: 19, bold: true, font: MONO_FONT }),
                ],
              }),
              new Paragraph({
                spacing: { before: 0, after: 35 },
                children: [
                  new TextRun({ text: shortVerifyUrl, color: COLORS.blue, size: 12, font: MONO_FONT }),
                ],
              }),
              new Paragraph({
                spacing: { before: 0, after: 0, line: 170 },
                children: [
                  new TextRun({
                    text: 'Scan QR code to verify live status & active module scope online.',
                    color: COLORS.slate,
                    size: 13,
                    font: FONT,
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });

  const footerTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 8, color: COLORS.borderLight },
      bottom: NO_BORDER,
      left: NO_BORDER,
      right: NO_BORDER,
      insideHorizontal: NO_BORDER,
      insideVertical: NO_BORDER,
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 50, type: WidthType.PERCENTAGE },
            borders: NO_BORDERS,
            margins: { top: isDense ? 130 : 180, right: 160, bottom: 40 },
            verticalAlign: VerticalAlign.BOTTOM,
            children: [
              new Paragraph({
                spacing: { before: 0, after: 45 },
                border: { bottom: { style: BorderStyle.SINGLE, size: 10, color: COLORS.navy, space: 4 } },
                children: [
                  new TextRun({
                    text: sigName,
                    italics: true,
                    color: '1E3A8A',
                    size: 32,
                    font: 'Georgia',
                  }),
                ],
              }),
              new Paragraph({
                spacing: { before: 40, after: 15 },
                children: [
                  new TextRun({ text: sigName, bold: true, color: COLORS.navy, size: 19, font: FONT }),
                ],
              }),
              new Paragraph({
                spacing: { before: 0, after: 120 },
                children: [
                  new TextRun({ text: sigTitle, color: COLORS.muted, size: 16, font: FONT }),
                ],
              }),
              new Table({
                width: { size: 95, type: WidthType.PERCENTAGE },
                borders: NO_BORDERS,
                rows: [
                  new TableRow({
                    children: [
                      new TableCell({
                        width: { size: 50, type: WidthType.PERCENTAGE },
                        borders: NO_BORDERS,
                        children: [
                          new Paragraph({
                            spacing: { before: 0, after: 12 },
                            children: [
                              new TextRun({ text: 'ISSUED DATE', color: COLORS.muted, size: 12, bold: true, font: MONO_FONT }),
                            ],
                          }),
                          new Paragraph({
                            spacing: { before: 0, after: 0 },
                            children: [
                              new TextRun({ text: issuedDate, color: COLORS.navy, size: 18, bold: true, font: MONO_FONT }),
                            ],
                          }),
                        ],
                      }),
                      new TableCell({
                        width: { size: 50, type: WidthType.PERCENTAGE },
                        borders: NO_BORDERS,
                        children: [
                          new Paragraph({
                            spacing: { before: 0, after: 12 },
                            children: [
                              new TextRun({ text: 'VALID THROUGH', color: COLORS.muted, size: 12, bold: true, font: MONO_FONT }),
                            ],
                          }),
                          new Paragraph({
                            spacing: { before: 0, after: 0 },
                            children: [
                              new TextRun({ text: validUntil, color: COLORS.navy, size: 18, bold: true, font: MONO_FONT }),
                            ],
                          }),
                        ],
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
          new TableCell({
            width: { size: 50, type: WidthType.PERCENTAGE },
            borders: NO_BORDERS,
            margins: { top: isDense ? 130 : 180, left: 60, bottom: 40 },
            verticalAlign: VerticalAlign.BOTTOM,
            children: [qrBoxTable],
          }),
        ],
      }),
    ],
  });

  const disclaimerParagraph = new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: isDense ? 120 : 170, after: 0, line: 170 },
    border: { top: { style: BorderStyle.SINGLE, size: 4, color: COLORS.borderLight, space: 6 } },
    children: [
      new TextRun({ text: 'Attestation Scope Notice: ', bold: true, color: COLORS.muted, size: 12, font: FONT }),
      new TextRun({
        text:
          'This credential confirms active software licensing and digital operational capability on the TechSeed platform as of the issue date, subject to ongoing live status verification at the QR URL above. TechSeed Lanka (Pvt) Ltd is a technology provider and does not certify physical guarding performance, personnel licensing, or assume third-party operational liability. Unlawful alteration renders this certificate void.',
        color: COLORS.muted,
        size: 12,
        font: FONT,
      }),
    ],
  });

  // Inner Hairline Frame (Electric Blue)
  const innerFrame = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        height: { value: 15520, rule: HeightRule.ATLEAST },
        children: [
          new TableCell({
            borders: {
              top: { style: BorderStyle.SINGLE, size: 8, color: COLORS.blue },
              bottom: { style: BorderStyle.SINGLE, size: 8, color: COLORS.blue },
              left: { style: BorderStyle.SINGLE, size: 8, color: COLORS.blue },
              right: { style: BorderStyle.SINGLE, size: 8, color: COLORS.blue },
            },
            margins: { top: 360, bottom: 260, left: 430, right: 430 },
            verticalAlign: VerticalAlign.TOP,
            children: [
              headerTable,
              ...heroParagraphs,
              tierTable,
              ...attestationParagraphs,
              ...zoneChildren,
              new Paragraph({ spacing: { before: isDense ? 130 : 210, after: 0 }, text: '' }),
              footerTable,
              disclaimerParagraph,
            ],
          }),
        ],
      }),
    ],
  });

  // Outer Frame (Deep Navy)
  const outerFrame = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            borders: {
              top: { style: BorderStyle.SINGLE, size: 22, color: COLORS.navy },
              bottom: { style: BorderStyle.SINGLE, size: 22, color: COLORS.navy },
              left: { style: BorderStyle.SINGLE, size: 22, color: COLORS.navy },
              right: { style: BorderStyle.SINGLE, size: 22, color: COLORS.navy },
            },
            margins: { top: 65, bottom: 65, left: 65, right: 65 },
            children: [innerFrame],
          }),
        ],
      }),
    ],
  });

  const doc = new Document({
    creator: 'TechSeed Lanka (Pvt) Ltd',
    title: `TechSeed Verified Certificate — ${certId}`,
    description: `Digital Workforce Operations Certificate for ${clientName}`,
    sections: [
      {
        properties: {
          page: {
            size: {
              width: 11906, // A4 width (210mm)
              height: 16838, // A4 height (297mm)
            },
            margin: {
              top: 400,
              bottom: 360,
              left: 420,
              right: 420,
            },
          },
        },
        children: [outerFrame],
      },
    ],
  });

  await fs.mkdir(OUTPUT_DIR, { recursive: true });
  const slug = sanitizeSlug(clientName);
  const outName = `${certId}_${slug}.docx`;
  const outPath = path.join(OUTPUT_DIR, outName);
  const buffer = await Packer.toBuffer(doc);
  await fs.writeFile(outPath, buffer);

  console.log(
    `✓ Generated ${path.relative(REPO_ROOT, outPath)} (${(buffer.length / 1024).toFixed(1)} KB)` +
      ` · ${active.length} active, ${upcoming.length} upcoming` +
      (clientLogo ? ' · client logo embedded' : '') +
      ` · QR → ${verifyUrl}`
  );
  return outPath;
}

async function main() {
  const args = process.argv.slice(2);
  if (args.length === 0) {
    console.error('Usage: node tools/certificate-generator/generate.mjs <CERTIFICATE_ID | --all>');
    process.exit(1);
  }

  const catalog = JSON.parse(await fs.readFile(CATALOG_PATH, 'utf8'));
  const sharedAssets = {
    techSeedLogo: await buildTechSeedLogoPng(),
  };

  if (args[0] === '--all') {
    const files = (await fs.readdir(CERTS_DIR)).filter((f) => f.endsWith('.json'));
    if (files.length === 0) {
      console.log('No certificate JSON files found in', CERTS_DIR);
      return;
    }
    for (const file of files) {
      await generateCertificate(path.join(CERTS_DIR, file), catalog, sharedAssets);
    }
    return;
  }

  const requested = args[0].replace(/\.json$/i, '').trim();
  const files = (await fs.readdir(CERTS_DIR)).filter((f) => f.endsWith('.json'));
  const matchFile = files.find((f) => f.toUpperCase() === `${requested.toUpperCase()}.JSON`);
  if (!matchFile) {
    console.error(`Certificate JSON not found for ID "${requested}" in ${CERTS_DIR}`);
    process.exit(1);
  }

  await generateCertificate(path.join(CERTS_DIR, matchFile), catalog, sharedAssets);
}

main().catch((err) => {
  console.error('Failed to generate certificate:', err);
  process.exit(1);
});
