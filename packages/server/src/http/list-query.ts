import { type ListQuery, type ListSpec, parseListQuery } from '@workampo/protocol/list-query'
import { z } from 'zod'

// The input stays a record of strings so the typed client can send `listQueryParams(query)`;
// a key given twice reaches the validator as an array, which `parseListQuery` refuses.
export function listQuerySchema(spec: ListSpec) {
  return z
    .record(z.string(), z.union([z.string(), z.array(z.string())]))
    .transform((raw, context): ListQuery => {
      const parsed = parseListQuery(spec, raw)
      if (parsed.ok) return parsed.query
      context.addIssue({ code: 'custom', path: [parsed.field], message: 'invalid' })
      return z.NEVER
    })
}
