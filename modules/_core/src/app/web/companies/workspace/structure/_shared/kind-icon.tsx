import { type CoreKind, coreKindOf } from '#domain/companies/units/unit-kind/unit-kind'

const KIND_PATHS: Record<CoreKind, string> = {
  site: 'M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  area: 'M3 3h18v18H3zM3 9h18M9 9v12',
  team: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
  building: 'M5 21V3h14v18M2 21h20M9 7h2M13 7h2M9 11h2M13 11h2M10 21v-5h4v5',
  store: 'M3 21V8l9-5 9 5v13M7 21v-8h10v8M7 17h10',
}

// The icon of a core type, inside its badge or, larger, in the field's list; a type of the company's own has none.
export function kindIcon(kind: string, size = 12) {
  const core = coreKindOf(kind)
  if (!core) return undefined

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={KIND_PATHS[core]} />
    </svg>
  )
}
