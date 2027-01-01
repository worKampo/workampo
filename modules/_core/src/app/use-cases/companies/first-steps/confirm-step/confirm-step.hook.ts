import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useApiClient } from '../../../_shared/api-client-context'
import { confirmCompany, confirmStructure } from '../../_api/first-steps.api'
import { historyQueryKeys, latestChangesQueryPrefix } from '../../_api/history-query-keys'
import { companyContextQueryKey, firstStepsQueryKey } from '../../_api/query-keys'
import { isForbidden } from '../../_shared/forbidden'
import type { FirstSteps } from '../read-first-steps/read-first-steps.hook'

const CONFIRMATIONS = { review_company: confirmCompany, organize_structure: confirmStructure }

export type ConfirmableStep = keyof typeof CONFIRMATIONS

// «Está bien así»: the step is done at once, for the whole company. A refusal says the role on screen is no longer so.
// The company goes with each call: the person may open another one before the answer arrives.
export function useConfirmStep(key: ConfirmableStep) {
  const client = useApiClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (slug: string) => CONFIRMATIONS[key](client, slug),
    onSuccess: async (_, slug) => {
      const steps = firstStepsQueryKey(slug)
      // An older answer still on its way would bring the step back.
      await queryClient.cancelQueries({ queryKey: steps })
      queryClient.setQueryData<FirstSteps>(
        steps,
        (read) =>
          read && {
            items: read.items.map((step) => (step.key === key ? { ...step, isDone: true } : step)),
          },
      )
      for (const queryKey of [historyQueryKeys(slug), latestChangesQueryPrefix(slug)])
        void queryClient.invalidateQueries({ queryKey })
    },
    onError: (error, slug) => {
      if (isForbidden(error))
        void queryClient.invalidateQueries({ queryKey: companyContextQueryKey(slug) })
    },
  })
}
