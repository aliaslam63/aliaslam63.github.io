import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const posts = defineCollection({
  // Published posts live in posts/ (committed). Drafts live in drafts/ (gitignored, so a
  // draft is never public, not even as source on GitHub). Both share one URL namespace.
  loader: glob({
    base: './src/content',
    pattern: '{posts,drafts}/**/*.md',
    generateId: ({ entry }) => entry.replace(/^(posts|drafts)\//, '').replace(/\.md$/, ''),
  }),
  schema: z.object({
    title: z.string(),
    description: z.string().max(200),
    pubDate: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
    category: z.enum([
      'debugging', 'performance', 'operations', 'data-integrity',
      'releases', 'security', 'architecture', 'tooling',
    ]),
    tags: z.array(z.string()).default([]),
    // Drafts render in `npm run dev` only, never in the published build.
    draft: z.boolean().default(true),
  }),
});

export const collections = { posts };
