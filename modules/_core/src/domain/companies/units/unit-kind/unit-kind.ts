import { personText } from '../../../_shared/person-text/person-text'

// The types of unit every company has, in the order the field offers them (ADR-0072). A unit stores the key of one
// of these or the text of a type of the company's own.
export const CORE_KINDS = ['site', 'area', 'team', 'building', 'store'] as const
export type CoreKind = (typeof CORE_KINDS)[number]

// Where a unit hangs: the company's own row (`isRoot`), or a unit of some type.
export type KindPlace = { isRoot: boolean; kind: string }

// The names are here and not in the locale files because the server recognises them in every language at once.
const NAMES = {
  site: { es: 'Sede', en: 'Site', ca: 'Seu' },
  area: { es: 'Área', en: 'Area', ca: 'Àrea' },
  team: { es: 'Equipo', en: 'Team', ca: 'Equip' },
  building: { es: 'Edificio', en: 'Building', ca: 'Edifici' },
  store: { es: 'Almacén', en: 'Warehouse', ca: 'Magatzem' },
} as const satisfies Record<CoreKind, Record<'es' | 'en' | 'ca', string>>

const isCoreKind = (text: string): text is CoreKind =>
  (CORE_KINDS as readonly string[]).includes(text)

const plain = (text: string) =>
  personText(text).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

const KIND_OF_NAME = new Map(
  CORE_KINDS.flatMap((kind) =>
    Object.values(NAMES[kind]).map((name): [string, CoreKind] => [plain(name), kind]),
  ),
)

// The core type a text names: its key as it is stored, or its name in any language, whatever the case and accents.
export function coreKindOf(text: string): CoreKind | undefined {
  return isCoreKind(text) ? text : KIND_OF_NAME.get(plain(text))
}

// What a unit stores for the type a person wrote, and what a row stored by its name before the keys reads as.
export function kindOf(text: string): string {
  return coreKindOf(text) ?? personText(text)
}

// A type as a person reads it: a core one in their language (English when there is none), an own one as written.
export function kindName(kind: string, language: string): string {
  const core = coreKindOf(kind)
  if (!core) return kind
  const names: Record<string, string> = NAMES[core]

  return (Object.hasOwn(names, language) ? names[language] : undefined) ?? NAMES[core].en
}

// Whether a unit of this type can hang there: a site only from the company; a building from the company, a site, an
// area or a unit of an own type; anything else, from anywhere.
export function kindFits(kind: string, place: KindPlace): boolean {
  if (place.isRoot) return true
  const core = coreKindOf(kind)
  if (core === 'site') return false
  if (core !== 'building') return true
  const above = coreKindOf(place.kind)

  return above === undefined || above === 'site' || above === 'area'
}

// The core types that can hang there, in their order.
export function kindsFor(place: KindPlace): CoreKind[] {
  return CORE_KINDS.filter((kind) => kindFits(kind, place))
}

// Types in use, each once: the core ones first, in their order, then the company's own as they came.
export function kindsInOrder(kinds: readonly string[]): string[] {
  const used = new Set(kinds.map(kindOf))

  return [...CORE_KINDS.filter((kind) => used.delete(kind)), ...used]
}
