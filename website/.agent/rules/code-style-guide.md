---
trigger: always_on
---

# Astro Development, Design System & Performance Code Style Guide

This guide defines the brand positioning, visual design system, architectural rules, coding standards, and optimization frameworks required to build a world-class TechSeed Lanka website — maintaining 100/100 scores across Lighthouse metrics, low runtime latency (INP ≤ 200ms), and high extractability for AI Answer Engines (AEO).

---

## 1. Brand Positioning & Design System (Full Obsidian Dark Mode)

### Positioning & Audience
- **Brand Identity:** **Custom Software & Digital Transformation Agency** that also offers ready-made business software products (Payroll & HR, Restaurant POS, Retail POS, Accounting, Web Development).
- **Primary Audience:** **Sri Lankan SMEs & Enterprises** (Founders, CEOs, CFOs, and Operations Heads).
- **Tone & Messaging:** Lead every section with clear business outcomes (automation, compliance, reliability, scale) backed by engineering depth — avoid vague agency buzzwords and unnecessary developer jargon.
- **Fact Consistency:** TechSeed was founded in **2015** (**11+ years** of experience as of 2026). Keep experience and project counts aligned across every page and component.

### Full Obsidian Dark Mode Palette (Vercel / Linear-Inspired)
- **Layered Dark Surfaces (Never Flat Black):**
  - Primary canvas: `#0A0A0A` (`bg-[#0A0A0A]` / `bg-background`)
  - Alternating section surface: `#0F1014` (`bg-[#0F1014]`)
  - Elevated card surface: `#111111` (`bg-[#111111]` / `bg-surface`)
  - Structural hairlines: `1px` `border-white/10`
- **Dark-Mode Typography (WCAG 2.2 AA Contrast):**
  - Primary headlines: `#FFFFFF` (`text-white`)
  - Body copy & quotes: `#D4D4D8` (`text-zinc-300`) / `#A1A1AA` (`text-text-secondary`)
  - Muted metadata: `#71717A` (`text-text-muted`)
- **Disciplined Accents:**
  - Electric Blue: `#0052CC` (primary dark), `#2563EB` (`primary-light`), and `#60A5FA` (`text-blue-400` for eyebrows, links, and active highlights on dark surfaces)
  - Emerald Status Cue: `#34D399` (`text-emerald-400`) sparingly for tiny live indicators only
- **No Rainbow Icons or Multi-Color Badges:** Never assign different hues (amber, violet, cyan, emerald) to adjacent icon tiles, avatars, or cards. Keep icons uniform monochrome (`text-zinc-300` → `text-white` on hover) inside dark obsidian containers (`bg-white/[0.04] border border-white/10`). Avoid generic yellow star ratings.
- **Consistent Full-Dark Parity:** Every route (Homepage, Solutions, Industries, Case Studies, About, Insights, Careers, Contact, Privacy Policy, Terms of Service) must use the exact same layered Obsidian Dark Mode system (`#0A0A0A` / `#0F1014` / `#111111` + `1px border-white/10`).

### Typography Pairing
- **Display & Body:** `Inter Variable` with tight negative tracking (`-0.03em` / `tracking-tight`) on display headlines.
- **Technical Metadata:** Monospace (`JetBrains Mono` / `ui-monospace`) for eyebrow tags (`01 / CUSTOM ENGINEERING`), step numbers (`01`–`05`), `EST. 2015` badges, and `tabular-nums` stats.

### Layout, Visuals & Conversion UX
- **1px Hairlines Over Heavy Shadows:** Favor razor-sharp `1px` structural borders, subtle dot/grid backgrounds, and architectural `+` crosshair corner markers instead of bulky drop-shadow cards.
- **Asymmetric Editorial Rhythm:** Vary layout cadence across sections — alternate left-aligned split headers, sticky two-column storytelling, and bento modules rather than centering every section heading.
- **Product & Architecture Visuals:** Showcase layered UI mockups, ecosystem data-flow diagrams, and crisp SVG architecture illustrations. **Avoid generic stock photos** (e.g., darkened Unsplash hero photos).
- **Consistent Dark-Mode Parity:** Every route (including Case Studies, Solution details, Contact, Privacy Policy, Terms of Service, Insights, and Careers) must follow the exact same Full Obsidian Dark Mode architecture (`#0A0A0A` / `#0F1014` / `#111111`).
- **Intent-Matched Conversion Paths:** Pair primary CTAs to visitor intent (**Scope a Custom Project** vs. **Book a Product Demo**), and provide clickable **WhatsApp Business** links (`https://wa.me/94772405177`) where appropriate for Sri Lankan buyers.

---

## 2. Architectural Philosophy

- **Zero-JS by Default:** Every component must compile to pure, semantic HTML. Client-side JavaScript is treated as a premium asset, not a default configuration.
- **AEO & RAG First:** Structure content layouts so that machine crawlers can instantly parse facts, relationships, and definitions without executing code strings.
- **Build-Time Computation:** Move content queries, asset optimization, and metadata generation to build time using Astro Content Collections and static compilation wherever possible.
- **Deployment Portability:** Keep 99% of pages statically prerenderable so the site remains cleanly deployable to either Cloudflare Pages (`@astrojs/cloudflare`) or Hostinger Static (`output: 'static'` + PHP contact endpoint).

---

## 3. Astro Component Blueprint

Every `.astro` file must maintain a clean separation between the compilation lifecycle script (Frontmatter) and the output markup.

### Layout Component Anatomy (`src/layouts/Layout.astro`)

```astro
---
import SEO from '../components/SEO.astro';
import Header from '../components/Header.astro';
import Footer from '../components/Footer.astro';
import '../styles/global.css';
import { ClientRouter } from 'astro:transitions';

export interface Props {
  title: string;
  description: string;
  image?: string;
  type?: 'website' | 'article' | 'profile';
  aeoSummary?: string;
  headerStyle?: 'transparent' | 'solid';
}

const { title, description, image, type, aeoSummary, headerStyle = 'transparent' } = Astro.props;
---

<!doctype html>
<html lang="en" class="scroll-smooth">
  <head>
    <ClientRouter />
    <SEO
      title={title}
      description={description}
      image={image}
      type={type}
      aeoSummary={aeoSummary}
    />
  </head>
  <body class="bg-background text-foreground min-h-screen flex flex-col antialiased selection:bg-primary-light selection:text-white overflow-x-hidden">
    <a href="#main-content" class="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:p-4 focus:bg-background focus:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-light">
      Skip to main content
    </a>

    <Header style={headerStyle} />

    <main id="main-content" class="flex-grow flex flex-col">
      <slot />
    </main>

    <Footer />
  </body>
</html>
```

---

## 4. View Transitions (`ClientRouter`) & SEO Guardrails

- **Single `astro:page-load` Initialization:** Client-side scripts inside `.astro` components **must initialize exclusively inside** `document.addEventListener('astro:page-load', initFn)`. Do **not** call `initFn()` immediately alongside the listener, which causes duplicate event bindings and broken state across View Transitions.
- **No Duplicate Title Suffixes:** Never include `| TechSeed Lanka` or `- TechSeed Lanka` inside a page's `title` prop. `SEO.astro` appends `| TechSeed Lanka` centrally to avoid double suffixes.
- **Single `<main>` Landmark:** `Layout.astro` already renders `<main id="main-content">`. Never nest another `<main>` tag inside pages wrapped by `Layout.astro`.
- **Clean URLs:** Never use `.html` extensions on internal links. Ensure every navigation, footer, and card link resolves to an active route (zero 404s or `href="#"` placeholders).

---

## 5. AEO (Answer Engine Optimization) Coding Standards

AI crawlers read web pages linearly and isolate definitions. Code structures must prioritize content density over stylistic wrappers.

### Rule 5.1: The "Answer-First" DOM Node

Every solution page, case study, article, or informational view must feature a dedicated, high-level summary block wrapped inside an independent semantic element directly below the primary heading.

```astro
<!-- GOOD: Semantic, Scannable, High Density -->
<article>
  <header>
    <p class="font-mono text-xs uppercase tracking-widest text-blue-600">01 / Solution</p>
    <h1>Enterprise Multi-Tenant Payroll Systems</h1>

    <!-- AI Extraction Target Node -->
    <div class="aeo-summary-box border border-white/10 border-l-2 border-l-blue-500 p-5 bg-[#111111] my-6">
      <p class="text-lg font-medium text-zinc-200 leading-relaxed">
        Our enterprise payroll module provides automated multi-company consolidation, real-time
        statutory compliance matching Sri Lankan labor rules, and instantaneous localized PDF ledger export.
      </p>
    </div>
  </header>

  <section>
    <!-- Deep Context Follows -->
  </section>
</article>
```

### Rule 5.2: Strict Semantic Document Outline

- Never skip heading levels (e.g., `<h1>` followed directly by an `<h3>`).
- Avoid generic unstyled `<div>` blocks for structural breaks. Use `<header>`, `<section>`, `<article>`, `<aside>`, and `<footer>`.
- Wrap tabular numerical records inside valid HTML `<table>` tags with native scopes (`th[scope="col"]` / `th[scope="row"]`).

---

## 6. Radical Performance & Asset Controls

### Rule 6.1: Image Optimization Pipeline

All rasterized graphics must utilize Astro's native asset handling suite (`astro:assets`). Explicit `width` and `height` layout configurations are mandatory to eliminate Cumulative Layout Shift (CLS).

```astro
---
// GOOD: Native optimization, modern AVIF target format, layout protection
import { Image } from 'astro:assets';
import dashboardPreview from '../assets/tech_dashboard_mockup.png';
---

<div class="relative w-full aspect-video">
  <Image
    src={dashboardPreview}
    alt="Interface preview of the TechSeed connected analytics dashboard showing payroll and operational metrics."
    width={1200}
    height={675}
    format="avif"
    loading="eager"
    fetchpriority="high"
    class="w-full h-full object-cover"
  />
</div>
```

### Rule 6.2: Client-Side Hydration Constraints (Islands Architecture)

If framework UI islands are introduced, interactive script payloads must be delayed using targeted hydration directives. **Never use `client:load` unless an element is functional in the immediate initial viewport.**

```astro
<!-- Native Header: Hydrates immediately for navigation accessibility -->
<InteractiveNav client:load />

<!-- Deferred Hydration: Executes only when scrolled into view -->
<ComplexCalculator client:visible />

<!-- Background Idle Hydration: Executes during idle time -->
<SecondaryWidget client:idle />
```

---

## 7. UI/UX Accessibility Commitments (WCAG 2.2 AA)

- **Interactive Target Sizing:** Interactive items, including buttons and contextual text links, must offer an active touch footprint of at least `24px × 24px`.
- **Contrast Discipline:** Maintain ≥ 4.5:1 contrast for normal text and ≥ 3:1 for large text and UI components on both obsidian dark and crisp light surfaces.
- **Reduced Motion:** Respect `@media (prefers-reduced-motion: reduce)` for scroll reveals, marquees, floating illustrations, and count-up counters.
- **Focus Ring Parameters:** Global interactive boundaries must maintain clear visibility when navigated via keyboard:

```css
/* src/styles/global.css */
@layer base {
  *:focus-visible {
    outline: 2px solid #2563EB;
    outline-offset: 4px;
    border-radius: 2px;
  }
}
```

---

## 8. Directory Structure Blueprint

Enforce the following structure matching the active `website/` project layout:

```text
website/
├── .agent/
│   └── rules/
│       └── code-style-guide.md   # Always-on architecture & design system rules
├── public/                       # Static root assets (favicon.svg, robots.txt, og-image.jpg)
├── src/
│   ├── assets/                   # Raw source graphics, brand SVGs, and industry images
│   ├── components/               # Reusable Astro components (Header, Footer, SEO, SolutionsGrid, etc.)
│   ├── content/
│   │   ├── careers/              # Career role entries (Markdown/MDX)
│   │   ├── case-studies/         # Outcome-driven Sri Lankan case studies
│   │   ├── insights/             # Technical & digital transformation articles
│   │   └── services/             # Solution detail entries (payroll-hr, pos, accounting, custom, web)
│   ├── content.config.ts         # Strict Zod collection schemas (Astro Content Layer)
│   ├── data/
│   │   └── client_logos/         # Verified, monochrome-ready client logo assets
│   ├── layouts/
│   │   └── Layout.astro          # Master document shell (ClientRouter, SEO, Header, Footer)
│   ├── pages/
│   │   ├── api/contact.ts        # Turnstile + Brevo contact endpoint
│   │   ├── careers/              # Careers index & [slug] detail routes
│   │   ├── case-studies/         # Case studies index & [slug] detail routes
│   │   ├── insights/             # Insights index & [slug] detail routes
│   │   ├── solutions/            # Solutions index & [slug] detail routes
│   │   ├── about.astro
│   │   ├── contact.astro
│   │   ├── index.astro
│   │   ├── industries.astro
│   │   ├── privacy-policy.astro
│   │   └── terms-of-service.astro
│   └── styles/
│       └── global.css            # Tailwind v4 @theme tokens, hairline grids & motion utilities
└── astro.config.mjs              # Astro compilation & adapter configuration
```
