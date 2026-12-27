import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { ApiClient } from '../../../_shared/api-client'
import { useApiClient } from '../../../_shared/api-client-context'
import { ApiError } from '../../../_shared/api-error/api-error'
import {
  historyQueryKeys,
  latestChangesQueryPrefix,
  personQueryKey,
} from '../../_api/history-query-keys'
import { membersQueryKeys } from '../../_api/member-query-keys'
import { changeAccess, giveAccess, removeAccess } from '../../_api/people.api'
import { unitAccessQueryPrefix } from '../../_api/unit-query-keys'

type Where = { unitId: string }

export type AccessChange =
  | (Where & { kind: 'give'; roleKey: string; idempotencyKey: string })
  | (Where & { kind: 'change'; roleKey: string })
  | (Where & { kind: 'remove' })

type Who = { slug: string; userId: string }

function sendChange(client: ApiClient, { who, change }: { who: Who; change: AccessChange }) {
  if (change.kind === 'give') return giveAccess(client, { ...who, ...change })
  if (change.kind === 'change') return changeAccess(client, { ...who, ...change })

  return removeAccess(client, { ...who, ...change })
}

// Gives, changes or removes an access of a person. Their record is read again before it ends, also when the API refuses:
// a refusal says that what is on screen is no longer so.
export function useAccessChange(who: Who) {
  const client = useApiClient()
  const queryClient = useQueryClient()
  const { slug, userId } = who
  const refresh = () => {
    for (const queryKey of [
      membersQueryKeys(slug),
      unitAccessQueryPrefix(slug),
      historyQueryKeys(slug),
      latestChangesQueryPrefix(slug),
    ])
      void queryClient.invalidateQueries({ queryKey })

    return queryClient.invalidateQueries({ queryKey: personQueryKey(slug, userId) })
  }

  return useMutation({
    mutationFn: (change: AccessChange) => sendChange(client, { who, change }),
    onSuccess: refresh,
    onError: (error) =>
      error instanceof ApiError && error.status >= 400 && error.status < 500
        ? refresh()
        : undefined,
  })
}
