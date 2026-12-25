// What a person types and the app compares or keeps unique (a company or unit name, a unit kind, and the names to
// come): trimmed and in Unicode NFC, so «é» typed as one character or as «e» plus a combining accent is one text.
// Every new field of that kind goes through it before it is compared, checked or stored (code conventions).
export const personText = (text: string) => text.trim().normalize('NFC')

export type ParsedText =
  | { ok: true; value: string }
  | { ok: false; reason: 'required' | 'too_long' }

// Required and at most `max` characters, counted by code point once trimmed and in NFC. Kept exactly as typed
// otherwise: markup and any script are plain text.
export function parsePersonText(text: string, max: number): ParsedText {
  const value = personText(text)
  if (value === '') return { ok: false, reason: 'required' }
  if (Array.from(value).length > max) return { ok: false, reason: 'too_long' }
  return { ok: true, value }
}
