import { useQuery } from '@tanstack/react-query'
import { useApiClient } from '#app/use-cases/_shared/api-client-context'
import { listHistory } from '#app/use-cases/companies/_api/history.api'
import { latestChangesQueryKey } from '#app/use-cases/companies/_api/history-query-keys'

// As many as a record shows.
const LATEST = 5
const FRESH_MS = 5000

// Whose changes, as the address of the company's history says it: a unit and what it has inside, or a person.
export type ChangesOf = { unit: string } | { about: string }

// The latest changes of a unit or of a person, of the API's last 30 days. Asked for each time they show: the record
// they are in is where the unit or the person changes.
export function useLatestChanges({ slug, of }: { slug: string; of: ChangesOf }) {
  const client = useApiClient()
  const filters = 'unit' in of ? { unitId: [of.unit] } : { targetId: [of.about] }

  return useQuery({
    queryKey: latestChangesQueryKey(slug, filters),
    queryFn: () =>
      listHistory(client, { slug, request: { sort: '-createdAt', pageSize: LATEST, filters } }),
    select: ({ items }) => items.slice(0, LATEST),
    staleTime: 0,
    gcTime: FRESH_MS,
  })
}
