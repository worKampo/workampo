import { type QueryClient, useMutation, useQueryClient } from '@tanstack/react-query'
import type { Language } from '@workampo/i18n'
import type { ApiClient } from '../../../_shared/api-client'
import { useApiClient } from '../../../_shared/api-client-context'
import { ME_QUERY_KEY } from '../../_api/query-keys'
import { type getMe, updateMe } from '../../_api/session.api'

type Changes = Parameters<typeof updateMe>[1]

// Same session, so only me changes: never replaceSession. A late answer after a sign-out or another
// sign-in must not bring the previous account back.
export function useUpdateMe() {
  const client = useApiClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: Changes) => updateMe(client, input),
    onSuccess: (me, sent) => keepIfSameAccount(queryClient, { me, sent }),
  })
}

// For the router's guards, which run outside React.
export async function saveMyLanguage(
  { client, queryClient }: { client: ApiClient; queryClient: QueryClient },
  language: Language,
) {
  const sent = { language }
  keepIfSameAccount(queryClient, { me: await updateMe(client, sent), sent })
}

// The answer is the whole account as it was when saved: of two saves at once, the one that arrives last may carry an
// older value of what the other changed. So only what this one sent is taken over what is cached.
function keepIfSameAccount(
  queryClient: QueryClient,
  { me, sent }: { me: Awaited<ReturnType<typeof updateMe>>; sent: Changes },
) {
  const cached = queryClient.getQueryData<Awaited<ReturnType<typeof getMe>>>(ME_QUERY_KEY)
  if (cached?.id !== me.id) return

  queryClient.setQueryData(ME_QUERY_KEY, {
    ...me,
    ...cached,
    ...(sent.name !== undefined && { name: me.name }),
    ...(sent.language !== undefined && { language: me.language }),
  })
}
