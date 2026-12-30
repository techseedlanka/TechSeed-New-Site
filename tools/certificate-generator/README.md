# TechSeed Certificate Generator

Generates crisp, print-ready **1-Page A4 Portrait `.docx` certificates** with **real scannable QR codes** directly from the exact same JSON records that power `https://techseed.lk/verify/<ID>`.

## One-Time Setup
```bash
cd tools/certificate-generator
npm install
```

## Generate a Certificate

1. **Add or update the client** in Pages CMS (`app.pagescms.org` → **Certificates**), or create/edit `website/src/content/certificates/<ID>.json`.
2. *(Optional)* Drop the client's logo into `tools/certificate-generator/logos/<ID>.png` (also supports `.jpg`, `.jpeg`, `.webp`).
3. Pull the latest changes (`git pull`) and run:

```bash
# Single certificate
node tools/certificate-generator/generate.mjs TS-WF-2026-001

# All certificates
node tools/certificate-generator/generate.mjs --all
```

Output `.docx` files are saved to:
```
client_docs/certificates/<ID>_<ClientSlug>.docx
```

Open in Microsoft Word or LibreOffice to **Export as PDF** or print directly.
