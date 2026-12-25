import {
  type ParsedText,
  parsePersonText,
  personText,
} from '../../../_shared/person-text/person-text'

export const UNIT_NAME_MAX = 60
export const UNIT_KIND_MAX = 40

export type Sibling = { id: string; name: string }

export function parseUnitName(text: string): ParsedText {
  return parsePersonText(text, UNIT_NAME_MAX)
}

export function parseUnitKind(text: string): ParsedText {
  return parsePersonText(text, UNIT_KIND_MAX)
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
