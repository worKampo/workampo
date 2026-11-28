import { type QueryClient, useMutation, useQueryClient } from '@tanstack/react-query'
import type { Language } from '@workampo/i18n'
import type { ApiClient } from '../../../_shared/api-client'
import { useApiClient } from '../../../_shared/api-client-context'
import { ME_QUERY_KEY } from '../../_api/query-keys'
import { updateMe } from '../../_api/session.api'

// Same session, so only me changes: never replaceSession.
export function useUpdateMe() {
  const client = useApiClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: { language: Language }) => updateMe(client, input),
    onSuccess: (me) => queryClient.setQueryData(ME_QUERY_KEY, me),
  })
}

// For the router's guards, which run outside React.
export async function saveMyLanguage(
  { client, queryClient }: { client: ApiClient; queryClient: QueryClient },
  language: Language,
) {
  queryClient.setQueryData(ME_QUERY_KEY, await updateMe(client, { language }))
}
