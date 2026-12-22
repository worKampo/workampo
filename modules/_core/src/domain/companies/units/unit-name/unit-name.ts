import { personText } from '../../../_shared/person-text/person-text'

export const UNIT_NAME_MAX = 60
export const UNIT_KIND_MAX = 40

export type ParsedText =
  | { ok: true; value: string }
  | { ok: false; reason: 'required' | 'too_long' }

export type Sibling = { id: string; name: string }

// Trimmed and in NFC (`personText`), required and at most `max` characters, counted by code point after that.
// Kept exactly as typed otherwise: markup and any script are plain text.
function parseText(text: string, max: number): ParsedText {
  const value = personText(text)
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

// What two sibling names share when they collide, kept beside the name so a write can check it: case
// only is ignored (Spanish lower case, with a final sigma as a sigma, since lowering 'Σ' gives either
// by its place in the word); an accent makes another name, but not the way it was typed (NFC, note 573).
export const nameKey = (name: string) =>
  personText(name).toLocaleLowerCase('es').replaceAll('ς', 'σ')

// Whether a sibling already holds `name`. `selfId` is the unit being renamed or moved, which never collides
// with itself.
export function isNameTaken(
  name: string,
  place: { siblings: readonly Sibling[]; selfId?: string },
): boolean {
  const key = nameKey(name)
  return place.siblings.some(
    (sibling) => sibling.id !== place.selfId && nameKey(sibling.name) === key,
  )
}
