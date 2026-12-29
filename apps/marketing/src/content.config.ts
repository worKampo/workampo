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

export const collections = { guides }
