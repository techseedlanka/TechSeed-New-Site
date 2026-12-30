import { z, defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';

// 1. Case Studies Collection
const caseStudiesCollection = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/case-studies" }),
  schema: ({ image }) =>
    z.object({
      title: z.string().max(100, "Title cannot exceed 100 characters."),
      description: z.string().max(250, "Description is too long for SEO."),
      client: z.string(),
      industry: z.string(),
      date: z.date(),
      coverImage: image().optional(),
      coverImageAlt: z.string().optional(),
      isFeatured: z.boolean().default(false),
      aeoSummary: z.string().min(50).max(300),
    }),
});

// 2. Services Collection
const servicesCollection = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/services" }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      description: z.string(),
      icon: z.string(),
      logo: image().optional(),
      logoAlt: z.string().optional(),
      order: z.number().optional(),
      category: z.enum(['Agency Service', 'Business Product']).optional(),
      badge: z.string().optional(),
      highlights: z.array(z.string()).optional(),
      idealFor: z.array(z.string()).optional(),
      optionalModules: z.array(z.string()).optional(),
      faqs: z.array(z.object({ q: z.string(), a: z.string() })).optional(),
      ctaIntent: z.enum(['custom', 'demo']).optional(),
      aeoSummary: z.string().min(50).max(300),
    }),
});

// 3. Blog Collection
const blogCollection = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/blog" }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      summary: z.string().max(250),
      aeoSummary: z.string().min(50).max(300),
      author: z.string(),
      date: z.date(),
      coverImage: image().optional(),
      coverImageAlt: z.string().optional(),
      tags: z.array(z.string()).default([]),
    }),
});

// 4. Careers Collection
const careersCollection = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/careers" }),
  schema: () =>
    z.object({
      title: z.string(),
      department: z.string(),
      location: z.string(),
      type: z.enum(['Full-time', 'Part-time', 'Contract']),
      isActive: z.boolean().default(true),
    }),
});

// 5. Certificates Collection (TechSeed Verified Credentials)
const capabilityState = z.enum(['active', 'upcoming', 'excluded']).default('excluded');

const certificatesCollection = defineCollection({
  loader: glob({ pattern: "**/*.json", base: "./src/content/certificates" }),
  schema: () =>
    z.object({
      certificateId: z.string(),
      clientName: z.string(),
      industry: z.string().default('Security & Guarding Services'),
      tier: z.enum(['Core Verified', 'Operations Verified', 'Full-Spectrum Verified']),
      status: z.enum(['active', 'expired', 'revoked']).default('active'),
      issuedDate: z.string(),
      validUntil: z.string(),
      signatoryName: z.string().default(''),
      signatoryTitle: z.string().default('Director — TechSeed Lanka (Pvt) Ltd'),
      customNote: z.string().optional(),
      capabilities: z.object({
        attendance: capabilityState,
        vo_audits: capabilityState,
        approval_lock: capabilityState,
        ho_dashboard: capabilityState,
        biometric_sync: capabilityState,
        payroll: capabilityState,
        pointguard: capabilityState,
        supplymaster: capabilityState,
        wialon: capabilityState,
        client_portal: capabilityState,
      }),
      customCapabilities: z
        .array(
          z.object({
            name: z.string(),
            tag: z.string().default('Custom'),
            desc: z.string(),
            status: z.enum(['active', 'upcoming']).default('active'),
            buyerBenefitTitle: z.string().optional(),
            buyerBenefitDesc: z.string().optional(),
          })
        )
        .default([]),
    }),
});

// Export a single `collections` object to register our collections
export const collections = {
  'case-studies': caseStudiesCollection,
  'services': servicesCollection,
  'blog': blogCollection,
  'careers': careersCollection,
  'certificates': certificatesCollection,
};
