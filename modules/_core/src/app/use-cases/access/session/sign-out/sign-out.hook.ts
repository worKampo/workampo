import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useApiClient } from '../../../_shared/api-client-context'
import { signOut } from '../../_api/session.api'
import { replaceSession } from '../../me.hook'

// `onSignedOut` runs on the mutation itself, so it still runs when the component that started the sign-out has
// unmounted (per-call callbacks of `mutate` do not); it never runs on a failure.
export function useSignOut({ onSignedOut }: { onSignedOut?: () => void } = {}) {
  const client = useApiClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () => signOut(client),
    onSuccess: () => {
      replaceSession(queryClient, null)
      onSignedOut?.()
    },
  })
}
