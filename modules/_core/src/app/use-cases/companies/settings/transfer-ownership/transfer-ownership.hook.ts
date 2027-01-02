import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useApiClient } from '../../../_shared/api-client-context'
import { ApiError } from '../../../_shared/api-error/api-error'
import type { getCompanyContext } from '../../_api/companies.api'
import {
  historyQueryKeys,
  latestChangesQueryPrefix,
  personQueryKeys,
} from '../../_api/history-query-keys'
import { membersQueryKeys, ownerCandidatesQueryKey } from '../../_api/member-query-keys'
import { transferOwnership } from '../../_api/ownership.api'
import { companyContextQueryKey, myCompaniesQueryPrefix } from '../../_api/query-keys'
import { unitAccessQueryPrefix } from '../../_api/unit-query-keys'
import { isForbidden } from '../../_shared/forbidden'

// Who was chosen cannot receive it: no longer an administrator, or owns as many companies as they may.
const RECEIVER_REFUSALS = ['companies.receiver_unavailable', 'companies.receiver_at_limit']

export const isReceiverRefused = (error: unknown) =>
  error instanceof ApiError && RECEIVER_REFUSALS.includes(error.code)

type Context = Awaited<ReturnType<typeof getCompanyContext>>

// Gives the company to one of its administrators. Whoever does it is one of them from then on, which the page and the
// menu say at once. A refusal says that what is on screen is no longer so, and it is read again before it ends: who may
// receive it (409) or whose the company is (403). A lost answer (0) may have been a yes: whose it is is read again too,
// without waiting, as with no connection it would not end.
export function useTransferOwnership(slug: string) {
  const client = useApiClient()
  const queryClient = useQueryClient()
  const context = companyContextQueryKey(slug)

  return useMutation({
    mutationFn: (userId: string) => transferOwnership(client, { slug, userId }),
    onSuccess: async () => {
      // An older answer still on its way would bring the previous role back.
      await queryClient.cancelQueries({ queryKey: context })
      queryClient.setQueryData<Context>(
        context,
        (company) =>
          company && {
            ...company,
            role: 'admin',
            access: { ...company.access, role: 'admin', unit: null },
          },
      )
      for (const queryKey of [
        myCompaniesQueryPrefix,
        membersQueryKeys(slug),
        personQueryKeys(slug),
        unitAccessQueryPrefix(slug),
        historyQueryKeys(slug),
        latestChangesQueryPrefix(slug),
      ])
        void queryClient.invalidateQueries({ queryKey })
    },
    onError: async (error) => {
      if (isForbidden(error)) await queryClient.invalidateQueries({ queryKey: context })
      if (error instanceof ApiError && error.status === 0)
        void queryClient.invalidateQueries({ queryKey: context })
      if (isReceiverRefused(error))
        await queryClient.invalidateQueries({ queryKey: ownerCandidatesQueryKey(slug) })
    },
  })
}
