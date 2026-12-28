import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useApiClient } from '../../../_shared/api-client-context'
import { ApiError } from '../../../_shared/api-error/api-error'
import { undoChange } from '../../_api/history.api'
import {
  historyEntryQueryPrefix,
  historyQueryKeys,
  latestChangesQueryPrefix,
  personQueryKeys,
} from '../../_api/history-query-keys'
import { invitationQueryKeys, membersQueryKeys } from '../../_api/member-query-keys'
import { unitAccessQueryPrefix, unitsQueryKey } from '../../_api/unit-query-keys'

// Undoes a change by the id of its entry. What it touches is read again before it ends, also when the API refuses: a
// refusal says that what is on screen is no longer so.
export function useUndoChange(slug: string) {
  const client = useApiClient()
  const queryClient = useQueryClient()
  const refresh = () =>
    Promise.all(
      [
        unitsQueryKey(slug),
        unitAccessQueryPrefix(slug),
        membersQueryKeys(slug),
        invitationQueryKeys(slug),
        personQueryKeys(slug),
        historyQueryKeys(slug),
        historyEntryQueryPrefix(slug),
        latestChangesQueryPrefix(slug),
      ].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
    )

  return useMutation({
    mutationFn: (id: string) => undoChange(client, { slug, id }),
    onSuccess: refresh,
    onError: (error) =>
      error instanceof ApiError && error.status >= 400 && error.status < 500
        ? refresh()
        : undefined,
  })
}
