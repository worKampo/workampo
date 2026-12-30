import { createLazyRoute, createRoute } from '@tanstack/react-router'
import { meQueryOptions } from '#app/use-cases/access/me.hook'
import { rootRoute } from '../../_shared/router/_shared/root-route'
import { syncLanguage } from '../../access/language'

// Public: whoever has the link reads it, with a session or without. A splat, so a link cut at a slash is one that does
// not work, not an unknown page.
export const invitationRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/invite/$',
  staticData: { help: false, link: false },
  // Asked again, not read from the cache: the page depends on who opens it, and on their name.
  beforeLoad: async ({ context }) => {
    const me = await context.queryClient.fetchQuery(meQueryOptions(context.apiClient))
    await syncLanguage(context, { me, fromPage: false })

    return { mine: me?.email ?? '' }
  },
  loader: async ({ context, params }) => {
    const token = params._splat ?? ''
    const { loadInvitation } = await import('./accept-invite/accept-invite.loader')

    return {
      token,
      mine: context.mine,
      link: await loadInvitation(context, token),
    }
  },
  // Coming back after the code shows what the link says now, never what it said before.
  gcTime: 0,
}).lazy(() =>
  Promise.all([
    import('./accept-invite/accept-invite.page'),
    import('../../_shared/account-menu/account-menu.card-screen-account').then((m) =>
      m.preloadAccountMenu(),
    ),
  ]).then(([{ AcceptInvitePage }]) =>
    createLazyRoute('/invite/$')({ component: AcceptInvitePage }),
  ),
)
