# TechSeed Lanka - Astro Migration TODO List

## Core Architecture & Setup

- [x] Install and configure `@astrojs/tailwind` for utility-first styling.
- [x] Define global design tokens (WCAG 2.2 AA compliant colors, typography).
- [x] Set up local, self-hosted variable system fonts (zero layout shift).
- [x] Configure Astro Content Collections (`src/content/config.ts`) with strict Zod schemas for Case Studies, Services, and Insights.
- [x] Build a reusable SEO/AEO metadata component to inject dynamic JSON-LD structured data.

## Structural Components

- [x] Build accessible Header / Main Navigation (Astro Island if interactivity is needed, `client:idle`).
- [x] Build global Footer with rich internal links.
- [x] Create base page layouts with semantic HTML5 landmark tags (`<header>`, `<main>`, `<article>`, `<footer>`).
- [x] Implement optimized native `<Image />` component wrappers with `loading="eager"` + `fetchpriority="high"` for hero assets.

## Pages & Sections to Develop

### 1. Home Page

- [x] Hero Section (H1, AI-friendly summary, Primary CTA)
- [x] Client Logos Carousel / Grid
- [x] Services Overview
- [ ] Who We Are
- [ ] Featured Case Studies
- [ ] Testimonials / Social Proof
- [ ] Global CTA Section

### 2. Services

- [ ] Services Index Page
- [ ] Service Detail Layout (Custom Software, Cloud Infrastructure, UI/UX Systems)

### 3. Portfolio / Case Studies

- [ ] Case Studies Index
- [ ] Individual Case Study Layout (rendered from MDX collections)

### 4. About Us

- [ ] Company Mission & Vision
- [ ] Leadership / Team Section
- [ ] Core Values

### 5. Insights / Blog

- [ ] Insights Index Page
- [ ] Individual Article Layout (rendered from MDX collections with 1-2 sentence AEO summary)

### 6. Careers

- [ ] Careers Index & Culture
- [ ] Open Roles Layout (rendered from MDX collections)

### 7. Contact Us

- [ ] Contact Form (Interactive Astro Island)
- [ ] Locations & Direct Contact Info

## Performance & QA (Lighthouse 100/100 Target)

- [ ] Audit Core Web Vitals (INP < 200ms, LCP, CLS = 0).
- [ ] Verify WCAG 2.2 AA contrast ratios and keyboard focus states.
- [ ] Validate generated JSON-LD structured data for AI Answer Engines.
