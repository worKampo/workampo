import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useApiClient } from '../../../_shared/api-client-context'
import { ownerCandidatesQueryKey } from '../../_api/member-query-keys'
import { listOwnerCandidates } from '../../_api/ownership.api'
import { companyContextQueryKey } from '../../_api/query-keys'
import { isForbidden } from '../../_shared/forbidden'

export type OwnerCandidate = Awaited<ReturnType<typeof listOwnerCandidates>>['items'][number]

// Who may receive the company. Nothing is kept once the dialog closes: the next one starts from who may by then.
// A 403 says the company is someone else's by now: its context is read again before it ends, and the page tells it.
export function useOwnerCandidates(slug: string) {
  const client = useApiClient()
  const queryClient = useQueryClient()

  return useQuery({
    queryKey: ownerCandidatesQueryKey(slug),
    queryFn: async () => {
      try {
        return await listOwnerCandidates(client, slug)
      } catch (error) {
        if (isForbidden(error))
          await queryClient.invalidateQueries({ queryKey: companyContextQueryKey(slug) })
        throw error
      }
    },
    gcTime: 0,
  })
}
