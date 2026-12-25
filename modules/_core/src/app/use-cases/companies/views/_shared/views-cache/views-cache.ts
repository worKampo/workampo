import type { QueryClient } from '@tanstack/react-query'
import type { ViewTable } from '#domain/companies/views/saved-view/saved-view'
import type { ApiClient } from '../../../../_shared/api-client'
import { meQueryOptions } from '../../../../access/me.hook'
import { viewsQueryKey } from '../../../_api/view-query-keys'
import { listViews } from '../../../_api/views.api'
import type { SavedViews } from '../../list-views/list-views.hook'

export type ViewsOf = { slug: string; table: ViewTable }
type Session = { client: ApiClient; queryClient: QueryClient }

// Whose views the cache holds now.
export const personOf = ({ client, queryClient }: Session) =>
  queryClient.getQueryData(meQueryOptions(client).queryKey)?.id

const changesOf = ({ queryClient }: Session, at: ViewsOf) =>
  queryClient.getQueryState(viewsQueryKey(at))?.dataUpdateCount

export function changeViews(
  queryClient: QueryClient,
  { at, change }: { at: ViewsOf; change: (views: SavedViews) => SavedViews },
) {
  queryClient.setQueryData<SavedViews>(viewsQueryKey(at), (views) => views && change(views))
}

// Sends a change of the views and reads the list again: after one more or one less, since only the API knows whether
// there is room for another, and after a change it refused, which another device may have made impossible. `after` is
// the list as the change leaves it, for when it cannot be read; without it, one that went well reads nothing.
export async function sendChange<Sent>(
  session: Session,
  {
    at,
    send,
    after,
  }: {
    at: ViewsOf
    send: () => Promise<Sent>
    after?: (views: SavedViews, sent: Sent) => SavedViews
  },
) {
  const person = personOf(session)
  // Which view is in use stays as the table has it: its own request may still be on its way.
  const refresh = async (known: (views: SavedViews) => SavedViews): Promise<void> => {
    const changes = changesOf(session, at)
    const fresh = await listViews(session.client, at).catch(() => undefined)
    // A late answer after another sign-in must not put one person's views among the next one's.
    if (personOf(session) !== person) return
    // Read before another change that is already here: it may not have it.
    if (fresh && changesOf(session, at) !== changes) return refresh(known)
    changeViews(session.queryClient, {
      at,
      change: (views) => (fresh ? { ...fresh, last: views.last } : known(views)),
    })
  }

  try {
    const sent = await send()
    if (after) await refresh((views) => after(views, sent))

    return sent
  } catch (error) {
    void refresh((views) => views)
    throw error
  }
}
