import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'
import { useApiClient } from '../../../_shared/api-client-context'
import { ApiError } from '../../../_shared/api-error/api-error'
import { readInvitation } from '../../_api/invitations.api'
import { invitationQueryKey, membersQueryKeys } from '../../_api/member-query-keys'

const KEPT_MS = 30_000

const notSeen = (error: unknown): boolean =>
  error instanceof ApiError && (error.status === 404 || error.status === 403)

export type Invitation = Awaited<ReturnType<typeof readInvitation>>

// The record of an invitation, by its code. Asked again as the reader comes back to the tab: it may have been accepted
// or cancelled meanwhile. `isMissing`: there is none, or it is not for them. When it goes with the record open, `onLost`
// is called and the lists are asked again.
export function useInvitation({
  slug,
  altKey,
  onLost,
}: {
  slug: string
  altKey: string
  onLost: () => void
}) {
  const client = useApiClient()
  const queryClient = useQueryClient()
  const invitation = useQuery({
    queryKey: invitationQueryKey(slug, altKey),
    queryFn: () => readInvitation(client, { slug, ref: altKey }),
    staleTime: 0,
    gcTime: KEPT_MS,
    refetchOnWindowFocus: 'always',
  })
  const isUnseen = notSeen(invitation.error)
  const isLost = isUnseen && invitation.data !== undefined
  // A new function on each draw, so it is read when it is needed.
  const lose = useRef(onLost)
  useEffect(() => {
    lose.current = onLost
  })

  useEffect(() => {
    if (!isLost) return
    lose.current()
    void queryClient.invalidateQueries({ queryKey: membersQueryKeys(slug) })

    return () => queryClient.removeQueries({ queryKey: invitationQueryKey(slug, altKey) })
  }, [isLost, queryClient, slug, altKey])

  return { ...invitation, isError: invitation.isError && !isLost, isMissing: isUnseen && !isLost }
}
