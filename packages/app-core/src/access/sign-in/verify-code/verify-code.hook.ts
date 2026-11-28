import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useApiClient } from '../../../_shared/api-client-context'
import { getMe } from '../../_api/session.api'
import { verifyCode } from '../../_api/sign-in.api'
import { replaceSession } from '../../me.hook'

export function useVerifyCode() {
  const client = useApiClient()
  const queryClient = useQueryClient()

  return useMutation({
    // The sign-in answers only id and email: the saved language comes from me. If me fails, the
    // person is still signed in, so the session is replaced with what the sign-in gave.
    mutationFn: async (input: { email: string; code: string }) => {
      const user = await verifyCode(client, input)

      return getMe(client).catch(() => user)
    },
    onSuccess: (me) => replaceSession(queryClient, me),
  })
}
