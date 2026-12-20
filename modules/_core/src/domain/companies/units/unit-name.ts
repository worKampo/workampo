export const UNIT_NAME_MAX = 60
export const UNIT_KIND_MAX = 40

export type ParsedText =
  | { ok: true; value: string }
  | { ok: false; reason: 'required' | 'too_long' }

export type Sibling = { id: string; name: string }

// Trimmed, required and at most `max` characters, counted by code point after trimming. Kept exactly as
// typed otherwise: markup and any script are plain text.
function parseText(text: string, max: number): ParsedText {
  const value = text.trim()
  if (value === '') return { ok: false, reason: 'required' }
  if (Array.from(value).length > max) return { ok: false, reason: 'too_long' }
  return { ok: true, value }
}

export function parseUnitName(text: string): ParsedText {
  return parseText(text, UNIT_NAME_MAX)
}

export function parseUnitKind(text: string): ParsedText {
  return parseText(text, UNIT_KIND_MAX)
}

// Siblings collide ignoring case only (Spanish lower case): an accent makes another name.
const fold = (name: string) => name.toLocaleLowerCase('es')

// Whether a sibling already holds `name`. `selfId` is the unit being renamed or moved, which never collides
// with itself.
export function isNameTaken(
  name: string,
  place: { siblings: readonly Sibling[]; selfId?: string },
): boolean {
  const folded = fold(name)
  return place.siblings.some(
    (sibling) => sibling.id !== place.selfId && fold(sibling.name) === folded,
  )
}
