import { type QueryClient, useQueryClient } from '@tanstack/react-query'
import type { RegisteredRouter } from '@tanstack/react-router'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { watchForbiddenActions } from '#app/use-cases/_shared/forbidden-actions'
import { companyContextQueryPrefix } from '#app/use-cases/companies/_api/query-keys'
import { useToast } from '../../toast/toast'

// Mounted once under the toast: any action that gets a 403 says so with an error toast (announced, with no
// focus move) and the screen refreshes what it shows (docs/design/patterns.md, "Errors inside the app").
// A request of a company answered `companies.no_access` (the last unit of the person's access went off while
// the company was open) drops the cached context and runs the router's loaders again: the company's loader
// fails with that 403 and its error page, «Ya no tienes acceso en...», takes the content.
// One answered `companies.not_found` does the same, with «Ya no estás en...», once the company itself says so.
const wasOpen = (queryClient: QueryClient) =>
  queryClient
    .getQueriesData({ queryKey: companyContextQueryPrefix })
    .some(([, data]) => data !== undefined)

export function ForbiddenActionWatch({ router }: { router?: RegisteredRouter }) {
  const { t } = useTranslation('common')
  const queryClient = useQueryClient()
  const toast = useToast()

  useEffect(
    () =>
      watchForbiddenActions(queryClient, {
        onForbidden: () => {
          toast({ tone: 'error', text: t('no_access.action') })
          void queryClient.invalidateQueries()
        },
        onLostAccess: () => {
          // Only a company that was open, its context cached with data: opened afresh, the loader's own 403
          // is the page already, and reloading for the page's other reads would run the loaders in a loop.
          if (!wasOpen(queryClient)) return
          // Deferred: removing now would cancel the failing request, and its caller would see CancelledError.
          setTimeout(() => {
            queryClient.removeQueries({ queryKey: companyContextQueryPrefix })
            void router?.invalidate()
          })
        },
        onNotFound: () => {
          if (!router || !wasOpen(queryClient)) return
          // Loaded only then: the signed-in shell's initial JS has a budget. Offline, the screen stays as it is.
          import('./forbidden-action-watch.removed-from-company').then(
            ({ leaveIfRemoved }) => leaveIfRemoved(queryClient, router),
            () => undefined,
          )
        },
      }),
    [queryClient, router, toast, t],
  )

  return null
}
