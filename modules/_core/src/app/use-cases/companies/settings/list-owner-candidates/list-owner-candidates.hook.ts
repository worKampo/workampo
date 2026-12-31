import { useQuery } from '@tanstack/react-query'
import { useApiClient } from '../../../_shared/api-client-context'
import { ownerCandidatesQueryKey } from '../../_api/member-query-keys'
import { listOwnerCandidates } from '../../_api/ownership.api'

export type OwnerCandidate = Awaited<ReturnType<typeof listOwnerCandidates>>['items'][number]

// Who may receive the company. Nothing is kept once the dialog closes: the next one starts from who may by then.
export function useOwnerCandidates(slug: string) {
  const client = useApiClient()

  return useQuery({
    queryKey: ownerCandidatesQueryKey(slug),
    queryFn: () => listOwnerCandidates(client, slug),
    gcTime: 0,
  })
}
