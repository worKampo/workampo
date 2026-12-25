import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useApiClient } from '../../../_shared/api-client-context'
import { deleteView } from '../../_api/views.api'
import { sendChange, type ViewsOf } from '../_shared/views-cache/views-cache'

export function useDeleteView(at: ViewsOf) {
  const client = useApiClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) =>
      sendChange(
        { client, queryClient },
        {
          at,
          send: () => deleteView(client, { slug: at.slug, id }),
          after: (views) => ({ ...views, items: views.items.filter((view) => view.id !== id) }),
        },
      ),
  })
}
