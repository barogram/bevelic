import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const posts = defineCollection({
  loader: glob({ base: './src/content/posts', pattern: '**/*.{md,mdx}' }),
  schema: z.object({
    title: z.string(), slug: z.string(), pubDatetime: z.string().refine((date) => Number.isFinite(Date.parse(date))),
    description: z.string().default(''), legacyPath: z.string().optional(),
    tags: z.array(z.string()).default([]), categories: z.array(z.string()).default([]),
    archivePeriod: z.string().regex(/^[0-9]{4}(?:-(?:0[1-9]|1[0-2]))?$/).optional(),
    topic: z.string(), series: z.string().optional(), experience: z.string().optional(), note: z.string().optional(), recordedOn: z.string().optional(), retrospective: z.boolean().default(false),
  }),
});
const pages = defineCollection({
  loader: glob({ base: './src/content/pages', pattern: '**/*.{md,mdx}' }),
  schema: z.object({ title: z.string(), path: z.string(), comments: z.boolean().default(false) }),
});
export const collections = { posts, pages };
