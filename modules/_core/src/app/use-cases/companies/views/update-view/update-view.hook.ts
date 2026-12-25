import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useApiClient } from '../../../_shared/api-client-context'
import { updateView } from '../../_api/views.api'
import { changeViews, refreshViews, type ViewsOf } from '../_shared/views-cache'

type UpdateViewVariables = Pick<Parameters<typeof updateView>[1], 'id' | 'input'>

export function useUpdateView(at: ViewsOf) {
  const client = useApiClient()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (variables: UpdateViewVariables) =>
      updateView(client, { slug: at.slug, ...variables }),
    onSuccess: (view) =>
      changeViews(queryClient, {
        at,
        change: (views) => ({
          ...views,
          items: views.items.map((each) => (each.id === view.id ? view : each)),
        }),
      }),
    onError: () => {
      void refreshViews({ client, queryClient }, { at })
    },
  })
}
