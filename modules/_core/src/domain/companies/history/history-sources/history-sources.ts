import { SUPPORT } from '../_shared/history-list'

// Each list is a filter with one of several values; empty, it does not filter.
export type HistoryFilters = {
  from: string
  // Null: until the last entry there is.
  to: string | null
  areas: readonly string[]
  actions: readonly string[]
  actorIds: readonly string[]
  targetIds: readonly string[]
  unitIds: readonly string[]
}

export type SupportFilters = Pick<HistoryFilters, 'from' | 'to' | 'actions' | 'targetIds'>

// What to ask of the company's own entries and of support's, which live apart; null where nothing can match.
// Support has no person to filter by: asking for a staff member's id finds nothing of theirs, so it tells nobody
// who acted. It has no unit either: it acts on the company, so only «Dónde: toda la empresa» holds it.
export function historySources(
  filters: HistoryFilters,
  { companyId }: { companyId: string },
): { own: HistoryFilters | null; support: SupportFilters | null } {
  const { from, to, areas, actions, actorIds, targetIds, unitIds } = filters
  const ownAreas = areas.filter((area) => /^[^.]+\.[^.]+$/.test(area))
  const ownActors = actorIds.filter((actor) => actor !== SUPPORT)
  // The root unit has the company's id, and everything hangs from it.
  const everywhere = unitIds.length === 0 || unitIds.includes(companyId)
  const asksOwn =
    (areas.length === 0 || ownAreas.length > 0) && (actorIds.length === 0 || ownActors.length > 0)
  const asksSupport =
    everywhere &&
    (areas.length === 0 || areas.includes(SUPPORT)) &&
    (actorIds.length === 0 || actorIds.includes(SUPPORT))

  return {
    own: asksOwn
      ? {
          ...filters,
          areas: ownAreas,
          actorIds: ownActors,
          unitIds: everywhere ? [] : unitIds,
        }
      : null,
    support: asksSupport ? { from, to, actions, targetIds } : null,
  }
}
