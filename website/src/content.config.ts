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

// Export a single `collections` object to register our collections
export const collections = {
  'case-studies': caseStudiesCollection,
  'services': servicesCollection,
  'blog': blogCollection,
  'careers': careersCollection,
};
