import { z } from 'zod'
import type { ParsedText } from '#domain/_shared/person-text/person-text'
import { parseUnitKind, parseUnitName } from '#domain/companies/units/unit-name/unit-name'

// The issue message is the reason ('required' or 'too_long'), which the form turns into its text.
function unitText(parse: (text: string) => ParsedText) {
  return z.string().transform((text, ctx) => {
    const parsed = parse(text)
    if (parsed.ok) return parsed.value
    ctx.addIssue({ code: 'custom', message: parsed.reason })

    return z.NEVER
  })
}

// The form validates with the same parsers as the API; the parent comes from where the form was opened.
export const createUnitFormSchema = z.object({
  name: unitText(parseUnitName),
  kind: unitText(parseUnitKind),
})
