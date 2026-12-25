import { queryOptions, useQuery } from '@tanstack/react-query'
import type { ViewTable } from '#domain/companies/views/saved-view/saved-view'
import type { ApiClient } from '../../../_shared/api-client'
import { useApiClient } from '../../../_shared/api-client-context'
import { viewsQueryKey } from '../../_api/view-query-keys'
import { listViews } from '../../_api/views.api'

// What the route has just loaded is not asked for again as the page draws.
const FRESH_MS = 5000

export type SavedViews = Awaited<ReturnType<typeof listViews>>

// Asked for each time the page opens, and never behind the person's back: the view they used on another device would
// change the table they are looking at.
export function viewsQueryOptions(client: ApiClient, at: { slug: string; table: ViewTable }) {
  return queryOptions({
    queryKey: viewsQueryKey(at),
    queryFn: () => listViews(client, at),
    staleTime: FRESH_MS,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
}

export function useViews(at: { slug: string; table: ViewTable }) {
  return useQuery(viewsQueryOptions(useApiClient(), at))
}
