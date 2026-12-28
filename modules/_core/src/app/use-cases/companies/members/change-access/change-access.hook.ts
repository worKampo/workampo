import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { ApiClient } from '../../../_shared/api-client'
import { useApiClient } from '../../../_shared/api-client-context'
import { ApiError } from '../../../_shared/api-error/api-error'
import {
  historyQueryKeys,
  latestChangesQueryPrefix,
  personQueryKey,
} from '../../_api/history-query-keys'
import {
  changeInvitationAccess,
  giveInvitationAccess,
  removeInvitationAccess,
} from '../../_api/invitations.api'
import { invitationQueryKeys, membersQueryKeys } from '../../_api/member-query-keys'
import { changeAccess, giveAccess, removeAccess } from '../../_api/people.api'
import { unitAccessQueryPrefix } from '../../_api/unit-query-keys'

type Where = { unitId: string }

export type AccessChange =
  | (Where & { kind: 'give'; roleKey: string; idempotencyKey: string })
  | (Where & { kind: 'change'; roleKey: string })
  | (Where & { kind: 'remove' })

// What a change answers: the entries it left in the history.
export type AccessChanged = { changes: { id: string; action: string }[] }

// A person, or an invitation still pending.
type Who = { slug: string } & ({ userId: string } | { invitationId: string })

function sendChange(
  client: ApiClient,
  { who, change }: { who: Who; change: AccessChange },
): Promise<AccessChanged> {
  if ('invitationId' in who) {
    if (change.kind === 'give') return giveInvitationAccess(client, { ...who, ...change })
    if (change.kind === 'change') return changeInvitationAccess(client, { ...who, ...change })

    return removeInvitationAccess(client, { ...who, ...change })
  }
  if (change.kind === 'give') return giveAccess(client, { ...who, ...change })
  if (change.kind === 'change') return changeAccess(client, { ...who, ...change })

  return removeAccess(client, { ...who, ...change })
}

// Gives, changes or removes an access of a person or an invitation. Its record is read again before it ends, also when the API refuses:
// a refusal says that what is on screen is no longer so.
export function useAccessChange(who: Who) {
  const client = useApiClient()
  const queryClient = useQueryClient()
  const { slug } = who
  const refresh = () => {
    for (const queryKey of [
      membersQueryKeys(slug),
      unitAccessQueryPrefix(slug),
      historyQueryKeys(slug),
      latestChangesQueryPrefix(slug),
    ])
      void queryClient.invalidateQueries({ queryKey })

    return queryClient.invalidateQueries({
      // The one of an invitation is kept by the code of its address, not by its id.
      queryKey: 'userId' in who ? personQueryKey(slug, who.userId) : invitationQueryKeys(slug),
    })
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
