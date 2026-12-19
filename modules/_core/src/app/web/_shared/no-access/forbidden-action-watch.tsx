import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { watchForbiddenActions } from '#app/use-cases/_shared/forbidden-actions'
import { useToast } from '../toast/toast'

// Mounted once under the toast: any action that gets a 403 says so with an error toast (announced, with no
// focus move) and the screen refreshes what it shows (docs/design/patterns.md, "Errors inside the app").
export function ForbiddenActionWatch() {
  const { t } = useTranslation('common')
  const queryClient = useQueryClient()
  const toast = useToast()

  useEffect(
    () =>
      watchForbiddenActions(queryClient, () => {
        toast({ tone: 'error', text: t('no_access.action') })
        void queryClient.invalidateQueries()
      }),
    [queryClient, toast, t],
  )

  return null
}
