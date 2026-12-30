import { hashKey, onlineManager, type QueryClient } from '@tanstack/react-query'
import type { ApiClient } from '../../_shared/api-client'
import { meQueryOptions } from '../me.hook'

type Me = { id: string; email: string }

// Another tab can sign out and sign in with another account: the cookie changes under this one, which still shows the
// first. `check` asks the server who is signed in, and any answer to that question that names another account calls
// `onChanged`, whoever asked. A sign-in or a sign-out of this tab writes me by hand, so it only says whose the tab is.
// A change sent while the question is open waits for the answer, and is never sent if the account is another one: the
// click that brings a window to the front can be the one that saves.
export function watchAccount({
  client,
  queryClient,
  onChanged,
}: {
  client: ApiClient
  queryClient: QueryClient
  onChanged: (me: Me) => Promise<void>
}) {
  const { queryKey } = meQueryOptions(client)
  const mutationCache = queryClient.getMutationCache()
  const { config } = mutationCache
  let owner = queryClient.getQueryData(queryKey)?.id
  let asking: Promise<void> | undefined
  let isLeaving = false

  const leave = async (me: Me) => {
    isLeaving = true
    // Deferred: forgetting now would cancel the answer that brought us here.
    await new Promise((resolve) => setTimeout(resolve))
    await onChanged(me).finally(() => {
      isLeaving = false
    })
  }

  const unsubscribe = queryClient.getQueryCache().subscribe((event) => {
    if (event.type !== 'updated' || event.action.type !== 'success') return
    if (event.query.queryHash !== hashKey(queryKey)) return
    const me: Me | null = event.query.state.data
    if (event.action.manual) {
      owner = me?.id
      return
    }
    // Nobody signed in: the tab is still of its account, should another one come later.
    if (!me) return
    const isAnother = owner !== undefined && owner !== me.id
    owner = me.id
    if (isAnother) void leave(me)
  })

  mutationCache.config = {
    ...config,
    onMutate: async () => {
      await asking
      if (isLeaving) await new Promise(() => {})
    },
  }

  return {
    // Offline there is nobody to ask, and a query would wait for the network with every change behind it.
    check: () => {
      if (owner === undefined || !onlineManager.isOnline()) return
      asking ??= queryClient
        .fetchQuery({ ...meQueryOptions(client), retry: false })
        .then(
          () => undefined,
          // No answer: the tab goes on as it was, and asks again next time.
          () => undefined,
        )
        .finally(() => {
          asking = undefined
        })
    },
    stop: () => {
      unsubscribe()
      mutationCache.config = config
    },
  }
}
