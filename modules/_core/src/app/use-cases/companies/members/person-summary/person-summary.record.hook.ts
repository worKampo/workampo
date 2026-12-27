import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'
import { useApiClient } from '../../../_shared/api-client-context'
import { ApiError } from '../../../_shared/api-error/api-error'
import { personQueryKey } from '../../_api/history-query-keys'
import { membersQueryKeys } from '../../_api/member-query-keys'
import { readPerson } from '../../_api/people.api'

export type Member = Awaited<ReturnType<typeof readPerson>>

const KEPT_MS = 30_000

const notSeen = (error: unknown): boolean =>
  error instanceof ApiError && (error.status === 404 || error.status === 403)

// A person's record. What their card already asked for shows at once and is asked again; so it is each time the reader
// comes back to the tab. `isMissing`: the reader may not see this person, or there is nobody. If they stop seeing them
// with the record open, `onLost` is called and the lists are asked again; what was read stays while the record closes.
export function useMember({
  slug,
  userId,
  onLost,
}: {
  slug: string
  userId: string
  onLost: () => void
}) {
  const client = useApiClient()
  const queryClient = useQueryClient()
  const member = useQuery({
    queryKey: personQueryKey(slug, userId),
    queryFn: () => readPerson(client, { slug, userId }),
    staleTime: 0,
    gcTime: KEPT_MS,
    refetchOnWindowFocus: 'always',
  })
  const isUnseen = notSeen(member.error)
  const isLost = isUnseen && member.data !== undefined
  // A new function on each draw, so it is read when it is needed.
  const lose = useRef(onLost)
  useEffect(() => {
    lose.current = onLost
  })

  useEffect(() => {
    if (!isLost) return
    lose.current()
    void queryClient.invalidateQueries({ queryKey: membersQueryKeys(slug) })

    return () => queryClient.removeQueries({ queryKey: personQueryKey(slug, userId) })
  }, [isLost, queryClient, slug, userId])

  return { ...member, isError: member.isError && !isLost, isMissing: isUnseen && !isLost }
}
