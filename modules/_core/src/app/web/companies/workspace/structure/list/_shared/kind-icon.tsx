// The base types the app brings show an icon inside their type badge (docs/design, the prototype); a company's own
// types show none. A unit's type is free text, so it is matched by the base type's name in any language.
const KIND_PATHS = {
  site: 'M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  area: 'M3 3h18v18H3zM3 9h18M9 9v12',
  team: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
}
const KIND_NAMES: Record<string, keyof typeof KIND_PATHS> = {
  sede: 'site',
  site: 'site',
  seu: 'site',
  área: 'area',
  area: 'area',
  àrea: 'area',
  equipo: 'team',
  team: 'team',
  equip: 'team',
}

export function kindIcon(kind: string) {
  const name = kind.trim().toLowerCase()
  // Own names only: a type called «constructor» is not a base type.
  const base = Object.hasOwn(KIND_NAMES, name) ? KIND_NAMES[name] : undefined
  if (!base) return undefined

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width={12}
      height={12}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={KIND_PATHS[base]} />
    </svg>
  )
}
