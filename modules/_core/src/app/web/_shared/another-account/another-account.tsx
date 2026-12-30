import { useQueryClient } from '@tanstack/react-query'
import type { RegisteredRouter } from '@tanstack/react-router'
import { clearShellMemory } from '@workampo/ui/layout'
import { Fragment, type ReactNode, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useApiClient } from '#app/use-cases/_shared/api-client-context'
import { watchAccount } from '#app/use-cases/access/account-watch/account-watch'
import { replaceSession } from '#app/use-cases/access/me.hook'
import { RouteLoader } from '../router/_shared/root-route'
import { useToast } from '../toast/toast'

// Around the pages: when this tab turns out to be of another account, it forgets the previous one and goes where
// signing in leads, with a notice (@id:access-778-3). The loader covers the pages meanwhile: the router needs them there to
// end its navigation. Then they start afresh, so nothing of the previous account stays, not even what was half written on
// a page both accounts open.
export function AnotherAccount({
  router,
  children,
}: {
  router: RegisteredRouter
  children: ReactNode
}) {
  const { i18n } = useTranslation('common')
  const queryClient = useQueryClient()
  const client = useApiClient()
  const toast = useToast()
  const [isLeaving, setIsLeaving] = useState(false)
  const [accounts, setAccounts] = useState(1)

  useEffect(() => {
    const { check, stop } = watchAccount({
      client,
      queryClient,
      onChanged: async (me) => {
        setIsLeaving(true)
        await replaceSession(queryClient, me)
        clearShellMemory()
        try {
          await router.navigate({ to: '/home', replace: true })
        } finally {
          setIsLeaving(false)
          setAccounts((count) => count + 1)
        }
        // Last, so it is in the language of this account and no other notice takes its place.
        toast({
          tone: 'success',
          text: i18n.t('common:another_account', { email: me.email }),
        })
      },
    })
    // The sign-in screens are nobody's: what is being typed there stays.
    const onReturn = () => {
      if (document.visibilityState === 'hidden') return
      if (!router.state.location.pathname.startsWith('/login')) check()
    }
    // Both: two windows side by side are always visible, and only the focus says which one is used.
    window.addEventListener('focus', onReturn)
    document.addEventListener('visibilitychange', onReturn)

    return () => {
      window.removeEventListener('focus', onReturn)
      document.removeEventListener('visibilitychange', onReturn)
      stop()
    }
  }, [client, i18n, queryClient, router, toast])

  return (
    <>
      <Fragment key={accounts}>{children}</Fragment>
      {isLeaving && (
        <div className="fixed inset-0 z-50">
          <RouteLoader />
        </div>
      )}
    </>
  )
}
