import { Avatar } from '@workampo/ui/content'
import type { ListFilterOption } from '@workampo/ui/data'
import type { UnitRow } from '#app/use-cases/companies/units/units.types'

export const placeAvatar = (name: string) => <Avatar kind="company" name={name} size="sm" />

// docs/design/patterns.md, «Filters»: an avatar only in a group with a search.
export const withAvatars = (options: ListFilterOption[]) =>
  options.length > 6 ? options : options.map(({ avatar: _, ...option }) => option)

// The units as in the tree, each with how far in it goes and what is above it, the company left out.
export function placesOf(units: UnitRow[]) {
  const seen = new Map<string, { depth: number; path: string }>()

  // The rows come in tree order, so a parent is always seen before its children.
  return units.map((unit) => {
    const above = seen.get(unit.parentId ?? '')
    const depth = above ? above.depth + 1 : 0
    const under = above?.path ?? ''
    const path = unit.isRoot ? '' : [under, unit.name].filter(Boolean).join(' › ')
    seen.set(unit.id, { depth, path })

    return { unit, depth, under }
  })
}

// The same units as the options of a filter; the company is «Toda la empresa».
export const placeOptions = (units: UnitRow[], wholeCompany: string): ListFilterOption[] =>
  withAvatars(
    placesOf(units).map(({ unit, depth, under }) => ({
      value: unit.id,
      label: unit.isRoot ? wholeCompany : unit.name,
      avatar: placeAvatar(unit.name),
      depth,
      ...(under && { under }),
    })),
  )
