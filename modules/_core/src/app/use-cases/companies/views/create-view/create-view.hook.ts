import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useApiClient } from '../../../_shared/api-client-context'
import { createView } from '../../_api/views.api'
import { refreshViews, type ViewsOf } from '../_shared/views-cache'

type CreateViewVariables = {
  input: Omit<Parameters<typeof createView>[1]['input'], 'table'>
  idempotencyKey: string
}

export function useCreateView(at: ViewsOf) {
  const client = useApiClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ input, idempotencyKey }: CreateViewVariables) =>
      createView(client, {
        slug: at.slug,
        input: { ...input, table: at.table },
        idempotencyKey,
      }),
    onSuccess: (view) =>
      refreshViews(
        { client, queryClient },
        { at, change: (views) => ({ ...views, items: [...views.items, view] }) },
      ),
    onError: () => {
      void refreshViews({ client, queryClient }, { at })
    },
  })
}
