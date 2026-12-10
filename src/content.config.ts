import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';
import { TOPIC_SLUGS } from './lib/topics.mjs';

const posts = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/posts' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      description: z.string(),
      pubDate: z.coerce.date(),
      updatedDate: z.coerce.date().optional(),
      tags: z.array(z.string()).default([]),
      topic: z.enum(TOPIC_SLUGS),
      draft: z.boolean().default(false),
      heroImage: image().optional(),
      series: z.string().optional(),
      seriesOrder: z.number().optional(),
    }),
});

export const collections = { posts };
