import { defineMiddleware } from 'astro:middleware';

const LINK_HEADER = [
  '<https://techseed.lk/llms.txt>; rel="describedby"; type="text/markdown"',
  '<https://techseed.lk/sitemap-index.xml>; rel="sitemap"; type="application/xml"',
  '<https://techseed.lk/.well-known/mcp/server-card.json>; rel="mcp-server-card"; type="application/json"',
].join(', ');

const HOMEPAGE_MARKDOWN = `# TechSeed Lanka

> Custom Software. Built to Run Your Business.
> Founded in 2015 in Sri Lanka · 11+ years · 70+ projects delivered · 50+ active business clients.

We engineer tailored software and digital transformation systems for Sri Lankan enterprises — backed by ready-made Payroll, Inventory, Patrol, and POS platforms proven in production.

## Core Services
- **Custom Software & Digital Transformation:** https://techseed.lk/solutions/custom-software
- **Web Development:** https://techseed.lk/solutions/web-development

## Ready-Made Business Software Suite
- **PayMaster** (Payroll & HR, 50–5,000+ staff, EPF/ETF/APIT): https://techseed.lk/solutions/payroll-hr
- **WorkForce** (Field attendance, cadre guardrails, Hik-Connect biometrics & fleet): https://techseed.lk/solutions/workforce
- **SupplyMaster** (3-level PO approvals, GRN/SRN, uniform loans & inventory): https://techseed.lk/solutions/supplymaster
- **PointGuard** (Standalone GPS & QR guard patrol monitoring & Client Portal): https://techseed.lk/solutions/pointguard
- **DineStream** (Commercial 6-channel Restaurant POS, KOT/BOT, Bain-Marie & 4-tab P&L): https://techseed.lk/solutions/restaurant-pos
- **TechSeed POS** (Fast 4 GB RAM Retail POS, EN/SI receipts, pack auto-break, mobile/cloud & pharmacy FEFO): https://techseed.lk/solutions/retail-pos

## Explore More
- **Solutions Overview:** https://techseed.lk/solutions
- **Industries We Serve:** https://techseed.lk/industries
- **Case Studies:** https://techseed.lk/case-studies
- **Blog:** https://techseed.lk/blog
- **About TechSeed:** https://techseed.lk/about
- **Careers:** https://techseed.lk/careers
- **Privacy Policy:** https://techseed.lk/privacy-policy
- **Terms of Service:** https://techseed.lk/terms-of-service

## Contact
- **Contact Form:** https://techseed.lk/contact
- **Email:** hello@techseed.lk
- **Phone / WhatsApp:** +94 77 240 51 77 (https://wa.me/94772405177)
- **Address:** 109B, Hanwella Road, Pallegama, Pepiliyawela, Western Province, Sri Lanka. 11741
- **Full Directory (llms.txt):** https://techseed.lk/llms.txt
- **Sitemap:** https://techseed.lk/sitemap-index.xml
`;

function prefersMarkdown(acceptHeader: string | null): boolean {
  if (!acceptHeader) return false;
  const lower = acceptHeader.toLowerCase();
  if (!lower.includes('text/markdown')) return false;
  const mdIdx = lower.indexOf('text/markdown');
  const htmlIdx = lower.indexOf('text/html');
  return htmlIdx === -1 || mdIdx < htmlIdx;
}

export const onRequest = defineMiddleware(async (context, next) => {
  const { request, url, isPrerendered } = context;

  // Serve crisp Markdown on GET / when an agent explicitly asks for text/markdown
  if (
    !isPrerendered &&
    request.method === 'GET' &&
    (url.pathname === '/' || url.pathname === '/index.html') &&
    prefersMarkdown(request.headers.get('accept'))
  ) {
    return new Response(HOMEPAGE_MARKDOWN, {
      status: 200,
      headers: {
        'Content-Type': 'text/markdown; charset=utf-8',
        'Vary': 'Accept',
        'Link': LINK_HEADER,
      },
    });
  }

  const response = await next();

  if (isPrerendered) {
    return response;
  }

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('text/html')) {
    return response;
  }

  const headers = new Headers(response.headers);
  headers.set('Link', LINK_HEADER);
  const existingVary = headers.get('Vary');
  if (!existingVary) {
    headers.set('Vary', 'Accept');
  } else if (!existingVary.toLowerCase().includes('accept')) {
    headers.set('Vary', `${existingVary}, Accept`);
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
});
