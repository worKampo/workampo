import type { QueryClient } from '@tanstack/react-query'
import type { ViewTable } from '#domain/companies/views/saved-view/saved-view'
import type { ApiClient } from '../../../_shared/api-client'
import { viewsQueryKey } from '../../_api/view-query-keys'
import { listViews } from '../../_api/views.api'
import type { SavedViews } from '../list-views/list-views.hook'

export type ViewsOf = { slug: string; table: ViewTable }

export function changeViews(
  queryClient: QueryClient,
  { at, change }: { at: ViewsOf; change: (views: SavedViews) => SavedViews },
) {
  queryClient.setQueryData<SavedViews>(viewsQueryKey(at), (views) => views && change(views))
}

// The list again after one more or one less, since only the API knows whether there is room for another, or after a
// change it refused, which another device may have made impossible. Which view is in use stays as the table has it: its
// own request may still be on its way. If it fails, `change` is what is known.
export async function refreshViews(
  { client, queryClient }: { client: ApiClient; queryClient: QueryClient },
  { at, change = (views) => views }: { at: ViewsOf; change?: (views: SavedViews) => SavedViews },
) {
  const fresh = await listViews(client, at).catch(() => undefined)
  changeViews(queryClient, {
    at,
    change: (views) => (fresh ? { ...fresh, last: views.last } : change(views)),
  })
}
