import { defineCollection } from 'astro:content'
import { z } from 'astro/zod'
import { namedGlob } from './_shared/named-glob'

// Not Starlight's own `docs` collection: it would publish each file at an address without /docs/.
const guides = defineCollection({
  loader: namedGlob({ base: './src/content/docs', pattern: '**/*.md' }),
  schema: z
    .object({
      title: z.string(),
      description: z.string(),
      updated: z.date(),
      // By the id of a section, a shorter name for «In this guide».
      short: z.record(z.string(), z.string()).optional(),
    })
    .strict(),
})

// An entry of the changelog: <date>-<slug>/<language>.md, in every language (ADR-0086).
const changelog = defineCollection({
  loader: namedGlob({ base: './src/content/changelog', pattern: '**/*.md' }),
  schema: z
    .object({
      title: z.string(),
      description: z.string(),
      kind: z.enum(['launch', 'improvement']),
      // Seen in local and in staging, never in production.
      draft: z.boolean().default(false),
    })
    .strict(),
})

// A legal text: <text>/<language>.md, in every language (ADR-0027).
const legal = defineCollection({
  loader: namedGlob({ base: './src/content/legal', pattern: '**/*.md' }),
  schema: z
    .object({
      title: z.string(),
      description: z.string(),
      updated: z.date(),
      version: z.string(),
      // The versions before this one, from the newest to the oldest.
      previous: z.array(z.string()).default([]),
      // Seen in local and in staging, never in production.
      draft: z.boolean().default(false),
    })
    .strict(),
})

export const collections = { guides, changelog, legal }
