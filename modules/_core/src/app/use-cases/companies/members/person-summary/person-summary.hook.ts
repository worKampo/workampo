import { useQuery } from '@tanstack/react-query'
import { useApiClient } from '../../../_shared/api-client-context'
import { ApiError } from '../../../_shared/api-error/api-error'
import { personQueryKey } from '../../_api/history-query-keys'
import { readPerson } from '../../_api/people.api'

// Long enough to pass over the same avatars; not so long that an email outlives the leave to see it.
const FRESH_MS = 30_000

// What a person's card says, asked for when it opens. `isDenied`: who asks may not see the people of the company;
// `isGone`: the person has just left it.
export function usePersonSummary(asked: { slug: string; userId: string }) {
  const client = useApiClient()
  const person = useQuery({
    queryKey: personQueryKey(asked.slug, asked.userId),
    queryFn: () => readPerson(client, asked),
    staleTime: FRESH_MS,
    gcTime: FRESH_MS,
  })
  const status = person.error instanceof ApiError ? person.error.status : undefined

  return { ...person, isDenied: status === 403, isGone: status === 404 }
}
