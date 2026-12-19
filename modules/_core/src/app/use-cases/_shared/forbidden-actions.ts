import type { QueryClient } from '@tanstack/react-query'
import { ApiError } from './api-error'

// An action (a mutation) the API answers 403: the person's access changed since the screen was drawn. The
// screen stays where it is; `onForbidden` tells the person and the caller refreshes what is shown, so the
// button of that action goes. Nothing is closed: what is written in a drawer or a dialog is not lost.
export function watchForbiddenActions(queryClient: QueryClient, onForbidden: () => void) {
  return queryClient.getMutationCache().subscribe((event) => {
    if (event.type !== 'updated' || event.action.type !== 'error') return
    if (event.action.error instanceof ApiError && event.action.error.status === 403) onForbidden()
  })
}
