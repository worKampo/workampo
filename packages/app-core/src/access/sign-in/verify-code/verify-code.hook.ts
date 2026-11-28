import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useApiClient } from '../../../_shared/api-client-context'
import { getMe } from '../../_api/session.api'
import { verifyCode } from '../../_api/sign-in.api'
import { replaceSession } from '../../me.hook'

export function useVerifyCode() {
  const client = useApiClient()
  const queryClient = useQueryClient()

  return useMutation({
    // The sign-in answers only id and email: the saved language comes from me.
    mutationFn: async (input: { email: string; code: string }) => {
      await verifyCode(client, input)

      return getMe(client)
    },
    onSuccess: (me) => replaceSession(queryClient, me),
  })
}
