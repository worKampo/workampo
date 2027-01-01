import type { QueryClient } from '@tanstack/react-query'
import { ApiError } from './api-error/api-error'

// Not an action of someone inside: the backoffice's sign-in turning away an email that is not of the team.
const isForbidden = (error: unknown) =>
  error instanceof ApiError && error.status === 403 && error.code !== 'access.not_staff'
// A member whose every unit is off: any request of that company answers it, whatever asked.
const isLostAccess = (error: unknown) =>
  isForbidden(error) && (error as ApiError).code === 'companies.no_access'
const isNotFound = (error: unknown) =>
  error instanceof ApiError && error.code === 'companies.not_found'

// An action (a mutation) the API answers 403: the person's access changed since the screen was drawn. The
// screen stays where it is; `onForbidden` tells the person and the caller refreshes what is shown, so the
// button of that action goes. Nothing is closed: what is written in a drawer or a dialog is not lost.
// A 403 `companies.no_access` from a query or a mutation is another thing: the person has nothing left in
// that company, so `onLostAccess` leaves it and no notice is raised.
// A 404 `companies.not_found` may be a person removed from the company or only something missing in it:
// `onNotFound` finds out which.
export function watchForbiddenActions(
  queryClient: QueryClient,
  {
    onForbidden,
    onLostAccess,
    onNotFound,
  }: { onForbidden: () => void; onLostAccess: () => void; onNotFound: () => void },
) {
  const stopMutations = queryClient.getMutationCache().subscribe((event) => {
    if (event.type !== 'updated' || event.action.type !== 'error') return
    const { error } = event.action
    if (isLostAccess(error)) onLostAccess()
    else if (isForbidden(error)) onForbidden()
    else if (isNotFound(error)) onNotFound()
  })
  const stopQueries = queryClient.getQueryCache().subscribe((event) => {
    if (event.type !== 'updated' || event.action.type !== 'error') return
    const { error } = event.action
    const [domain, name] = event.query.queryKey
    const isContext = domain === 'companies' && name === 'context'
    // The company's own context failing is the loader's page already: answering it would loop. Read again with
    // the company open, nobody else tells its 404.
    if (isNotFound(error) && (!isContext || event.query.state.data !== undefined)) onNotFound()
    if (isLostAccess(error) && !isContext) onLostAccess()
  })

  return () => {
    stopMutations()
    stopQueries()
  }
}
