import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useApiClient } from '../../../_shared/api-client-context'
import { createView } from '../../_api/views.api'
import { sendChange, type ViewsOf } from '../_shared/views-cache/views-cache'

type CreateViewVariables = {
  input: Omit<Parameters<typeof createView>[1]['input'], 'table'>
  idempotencyKey: string
}

export function useCreateView(at: ViewsOf) {
  const client = useApiClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ input, idempotencyKey }: CreateViewVariables) =>
      sendChange(
        { client, queryClient },
        {
          at,
          send: () =>
            createView(client, {
              slug: at.slug,
              input: { ...input, table: at.table },
              idempotencyKey,
            }),
          // A retry may answer with a view the list already has.
          after: (views, view) => ({
            ...views,
            items: [...views.items.filter(({ id }) => id !== view.id), view],
          }),
        },
      ),
  })
}
