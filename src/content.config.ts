import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const projects = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/projects' }),
  schema: z.object({
    order: z.number(),
    slug: z.string(),
    title: z.string(),
    categories: z.array(z.string()),
    tagsLabel: z.string(),
    excerpt: z.array(z.string()),
    year: z.string(),
    location: z.string(),
    cardImage: z.string(),
    heroImage: z.string(),
    heroTitle: z.string(),
    overview: z.array(z.string()),
    specs: z.array(z.object({ label: z.string(), value: z.string() })),
    gallery: z.array(z.array(z.string())),
    related: z.array(z.string()),
  }),
});

const blog = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/blog' }),
  schema: z.object({
    order: z.number(),
    slug: z.string(),
    title: z.string(),
    subtitle: z.string(),
    category: z.string(),
    author: z.string(),
    dateLabel: z.string(),
    date: z.string(),
    cardImage: z.string(),
    heroImage: z.string().nullable(),
  }),
});

export const collections = { projects, blog };
