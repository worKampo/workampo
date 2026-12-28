import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useApiClient } from '../../../_shared/api-client-context'
import { ApiError } from '../../../_shared/api-error/api-error'
import {
  historyQueryKeys,
  latestChangesQueryPrefix,
  personQueryKey,
} from '../../_api/history-query-keys'
import { membersQueryKeys } from '../../_api/member-query-keys'
import { removePerson } from '../../_api/people.api'
import { companyContextQueryKey } from '../../_api/query-keys'
import { unitAccessQueryPrefix } from '../../_api/unit-query-keys'

// Removes a person from the company. A refusal says that what is on screen is no longer so: their record is read again
// before it ends. Once removed it is not, since it is open and would answer that there is nobody; it is only no longer good.
// A 404 may be about the reader, removed too: the company is asked as well, and `isReaderOut` says so once it ends.
export function useRemoveMember({ slug, userId }: { slug: string; userId: string }) {
  const client = useApiClient()
  const queryClient = useQueryClient()
  const person = personQueryKey(slug, userId)
  const company = companyContextQueryKey(slug)

  const removal = useMutation({
    mutationFn: () => removePerson(client, { slug, userId }),
    onSuccess: () => {
      for (const queryKey of [
        membersQueryKeys(slug),
        unitAccessQueryPrefix(slug),
        historyQueryKeys(slug),
        latestChangesQueryPrefix(slug),
      ])
        void queryClient.invalidateQueries({ queryKey })
      void queryClient.invalidateQueries({ queryKey: person, refetchType: 'none' })
    },
    onError: async (error) => {
      if (!(error instanceof ApiError) || error.status < 400 || error.status >= 500) return
      void queryClient.invalidateQueries({ queryKey: membersQueryKeys(slug) })
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: person }),
        error.status === 404 &&
          queryClient.refetchQueries({ queryKey: company }, { cancelRefetch: false }),
      ])
    },
  })
  // Its page may have dropped the company already.
  const isReaderOut = () => {
    const state = queryClient.getQueryState(company)
    return (
      state?.data === undefined || (state.error instanceof ApiError && state.error.status === 404)
    )
  }

  return { ...removal, isReaderOut }
}
