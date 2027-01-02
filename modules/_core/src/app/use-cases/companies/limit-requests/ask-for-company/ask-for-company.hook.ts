import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { CompanyRequestKey } from '#domain/companies/platform-settings/limit-request/limit-request'
import { useApiClient } from '../../../_shared/api-client-context'
import { type AskVariables, askForCompany } from '../../_api/limit-requests.api'
import { invitationLimitQueryKey } from '../../_api/member-query-keys'
import { unitLimitQueryKey } from '../../_api/unit-query-keys'

const LIMIT_KEY_OF = {
  'core.max-people': invitationLimitQueryKey,
  'core.max-places': unitLimitQueryKey,
} as const satisfies Record<CompanyRequestKey, unknown>

// Asks for more for the company. Its limit carries the request, so it is read again also when it fails: somebody else
// asked first, or the limit changed.
export function useAskForCompany(slug: string, key: CompanyRequestKey) {
  const client = useApiClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (variables: AskVariables) => askForCompany(client, { slug, key, ...variables }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: LIMIT_KEY_OF[key](slug) }),
  })
}
