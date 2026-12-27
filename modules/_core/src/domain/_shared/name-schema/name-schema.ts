import { z } from 'zod'
import { personText } from '../person-text/person-text'

// C0/C1 controls plus the bidi marks and isolates that can reorder rendered text.
const FORBIDDEN_CHARS = /[\p{Cc}\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/u

// The name of a person or of a company, wherever it is given: 1 to 80 characters once trimmed.
export const nameSchema = z
  .string()
  .transform(personText)
  .pipe(
    z
      .string()
      .min(1)
      .max(80)
      .refine((value) => !FORBIDDEN_CHARS.test(value)),
  )
