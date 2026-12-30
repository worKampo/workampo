import { createLazyRoute, createRoute, redirect } from '@tanstack/react-router'
import type { Language } from '@workampo/i18n'
import { isLanguage } from '@workampo/i18n/resolve-language'
import { meQueryOptions } from '#app/use-cases/access/me.hook'
import { type AccessErrorCode, isAccessErrorCode } from '#domain/access/errors'
import { safeReturnTo } from '#domain/access/sign-in/return-to/return-to'
import { keepPageLanguage } from '../../_shared/i18n/i18n.page-language'
import { isInvitationPath, keptInvitation } from '../../_shared/invitation-way-back'
import { rootRoute } from '../../_shared/router/_shared/root-route'
import { syncLanguage } from '../language'

declare module '@tanstack/react-router' {
  // The email reaches the sign-in screens in memory: personal data never goes in a URL (@id:access-96-1). The way
  // back too when it must not show in one, such as the link of an invitation.
  interface HistoryState {
    signInEmail?: string
    signInReturnTo?: string | undefined
  }
}

export const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/login',
  staticData: { help: false, link: false },
  // The Google callback sends back only an error code; returnTo is the page that asked for a session.
  // lang is the language of the public page whose link led here.
  // All keys always present: the router spreads the raw search under this result, so an omitted
  // key would keep its unchecked value.
  validateSearch: (
    search: Record<string, unknown>,
  ): {
    error?: AccessErrorCode | undefined
    returnTo?: string | undefined
    lang?: Language | undefined
  } => ({
    error: isAccessErrorCode(search.error) ? search.error : undefined,
    returnTo: safeReturnTo(search.returnTo),
    lang: typeof search.lang === 'string' && isLanguage(search.lang) ? search.lang : undefined,
  }),
  // Already signed in: no form, straight to the page that asked or to the entry destination.
  beforeLoad: async ({ context, search, location }) => {
    const { storage } = context.browser
    if (search.lang) keepPageLanguage(storage, search.lang)
    const me = await context.queryClient.ensureQueryData(meQueryOptions(context.apiClient))
    if (me) throw search.returnTo ? redirect({ href: search.returnTo }) : redirect({ to: '/home' })
    // Also after signing out: the page no longer follows the account that left.
    // The way back is the one the page takes: an invitation has its own rules.
    const returnTo =
      search.returnTo ??
      safeReturnTo(location.state.signInReturnTo) ??
      (search.error && keptInvitation(storage))
    await syncLanguage(context, { me, fromPage: !(returnTo && isInvitationPath(returnTo)) })
  },
}).lazy(() =>
  import('./login/login.page').then(({ LoginPage }) =>
    createLazyRoute('/login')({ component: LoginPage }),
  ),
)

export const codeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/login/code',
  staticData: { help: false, link: false },
  // Only when the app starts here, on a reload: the screen that leads here has already asked for me and set the
  // language. An invitation has its own rules.
  beforeLoad: async ({ context, location }) => {
    const { queryKey } = meQueryOptions(context.apiClient)
    if (context.queryClient.getQueryData(queryKey) !== undefined) return
    const returnTo = safeReturnTo(location.state.signInReturnTo)
    await syncLanguage(context, { me: null, fromPage: !(returnTo && isInvitationPath(returnTo)) })
  },
}).lazy(() =>
  import('./code/code.page').then(({ CodePage }) =>
    createLazyRoute('/login/code')({ component: CodePage }),
  ),
)
