import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useApiClient } from '../../../_shared/api-client-context'
import { rememberView } from '../../_api/views.api'
import { changeViews, personOf, type ViewsOf } from '../_shared/views-cache/views-cache'

// The view the table is in now, for the next time it opens. Known here at once; one the API could not keep is not told
// (the table is as the person wants it), and the next change of view tries again.
export function useRememberView(at: ViewsOf) {
  const client = useApiClient()
  const queryClient = useQueryClient()
  const { mutate } = useMutation({
    // One that waited its turn while another person signed in is not theirs to keep.
    mutationFn: async ({ view, person }: { view: string; person: string | undefined }) => {
      if (personOf({ client, queryClient }) === person) await rememberView(client, { ...at, view })
    },
    // One at a time, so the last one chosen is the one kept.
    scope: { id: `views-last-${at.slug}-${at.table}` },
  })

  return (view: string) => {
    changeViews(queryClient, { at, change: (views) => ({ ...views, last: view }) })
    mutate({ view, person: personOf({ client, queryClient }) })
  }
}
