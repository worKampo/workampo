import { z } from 'zod'
import { personText } from '../../../_shared/person-text/person-text'
import { slugSchema } from '../../../_shared/slug/slug'

// C0/C1 controls plus the bidi marks and isolates that can reorder rendered text.
const FORBIDDEN_CHARS = /[\p{Cc}\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/u

const textSchema = z
  .string()
  .transform(personText)
  .pipe(
    z
      .string()
      .min(1)
      .max(80)
      .refine((value) => !FORBIDDEN_CHARS.test(value)),
  )

export function makeCreateCompanySchema(languages: readonly string[]) {
  return z.strictObject({
    name: textSchema,
    slug: slugSchema,
    defaultLanguage: z.string().refine((language) => languages.includes(language)),
    userName: textSchema.optional(),
  })
}
