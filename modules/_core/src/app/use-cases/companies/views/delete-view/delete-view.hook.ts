import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useApiClient } from '../../../_shared/api-client-context'
import { deleteView } from '../../_api/views.api'
import { refreshViews, type ViewsOf } from '../_shared/views-cache'

export function useDeleteView(at: ViewsOf) {
  const client = useApiClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => deleteView(client, { slug: at.slug, id }),
    onSuccess: (_, id) =>
      refreshViews(
        { client, queryClient },
        {
          at,
          change: (views) => ({ ...views, items: views.items.filter((view) => view.id !== id) }),
        },
      ),
    onError: () => {
      void refreshViews({ client, queryClient }, { at })
    },
  })
}
