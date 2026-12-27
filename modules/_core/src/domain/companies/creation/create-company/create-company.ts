import { z } from 'zod'
import { nameSchema } from '../../../_shared/name-schema/name-schema'
import { slugSchema } from '../../../_shared/slug/slug'

export function makeCreateCompanySchema(languages: readonly string[]) {
  return z.strictObject({
    name: nameSchema,
    slug: slugSchema,
    defaultLanguage: z.string().refine((language) => languages.includes(language)),
    userName: nameSchema.optional(),
  })
}
