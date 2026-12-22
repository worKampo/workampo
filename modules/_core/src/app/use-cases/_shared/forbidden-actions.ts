import type { QueryClient } from '@tanstack/react-query'
import { ApiError } from './api-error/api-error'

const isForbidden = (error: unknown) => error instanceof ApiError && error.status === 403
// A member whose every unit is off: any request of that company answers it, whatever asked.
const isLostAccess = (error: unknown) =>
  isForbidden(error) && (error as ApiError).code === 'companies.no_access'

// An action (a mutation) the API answers 403: the person's access changed since the screen was drawn. The
// screen stays where it is; `onForbidden` tells the person and the caller refreshes what is shown, so the
// button of that action goes. Nothing is closed: what is written in a drawer or a dialog is not lost.
// A 403 `companies.no_access` from a query or a mutation is another thing: the person has nothing left in
// that company, so `onLostAccess` leaves it and no notice is raised.
export function watchForbiddenActions(
  queryClient: QueryClient,
  { onForbidden, onLostAccess }: { onForbidden: () => void; onLostAccess: () => void },
) {
  const stopMutations = queryClient.getMutationCache().subscribe((event) => {
    if (event.type !== 'updated' || event.action.type !== 'error') return
    const { error } = event.action
    if (isLostAccess(error)) onLostAccess()
    else if (isForbidden(error)) onForbidden()
  })
  const stopQueries = queryClient.getQueryCache().subscribe((event) => {
    if (event.type !== 'updated' || event.action.type !== 'error') return
    // The company's own context failing is the loader's page already: answering it would loop.
    const [domain, name] = event.query.queryKey
    if (domain === 'companies' && name === 'context') return
    if (isLostAccess(event.action.error)) onLostAccess()
  })

  return () => {
    stopMutations()
    stopQueries()
  }
}
