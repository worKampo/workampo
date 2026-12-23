import { useQuery } from '@tanstack/react-query'
import { useApiClient } from '#app/use-cases/_shared/api-client-context'
import { listHistory } from '#app/use-cases/companies/_api/history.api'
import { latestChangesQueryKey } from '#app/use-cases/companies/_api/history-query-keys'

// As many as a record shows.
const LATEST = 5
const FRESH_MS = 5000

// The latest changes of a unit and of what it has inside, of the API's last 30 days. Asked for each time they show: the
// record they are in is where the unit changes.
export function useLatestChanges({ slug, unitId }: { slug: string; unitId: string }) {
  const client = useApiClient()

  return useQuery({
    queryKey: latestChangesQueryKey(slug, unitId),
    queryFn: () =>
      listHistory(client, {
        slug,
        request: { sort: '-createdAt', pageSize: LATEST, filters: { unitId: [unitId] } },
      }),
    select: ({ items }) => items.slice(0, LATEST),
    staleTime: 0,
    gcTime: FRESH_MS,
  })
}
