import { createRoute, redirect } from '@tanstack/react-router'
import { meQueryOptions } from '#app/use-cases/access/me.hook'
import { myCompaniesQueryOptions } from '#app/use-cases/companies/selection/list-my-companies/list-my-companies.hook'
import { entryDestination } from '#domain/companies/selection/entry-destination/entry-destination'
import { rootRoute } from '../../_shared/router/_shared/root-route'
import { inAppPath } from '../../_shared/router/in-app-path/in-app-path'
import { syncLanguage } from '../language'

// No page: it only sends the person where they start (@id:companies-91-7). `/` is worKampo's landing
// (apps/marketing), outside the SPA.
export const homeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/home',
  staticData: { help: false, link: false },
  beforeLoad: async ({ context }) => {
    const me = await context.queryClient.ensureQueryData(meQueryOptions(context.apiClient))
    // No returnTo: /home is where everyone lands anyway (@id:companies-91-8).
    if (!me) throw redirect({ to: '/login' })
    await syncLanguage(context, { me })
    // Fetched, not read from the cache: a company created a moment ago must count.
    const destination = entryDestination(
      await context.queryClient.fetchQuery(myCompaniesQueryOptions(context.apiClient)),
    )
    if (destination.kind === 'create') throw redirect({ to: '/companies/new' })
    if (destination.kind === 'choose') throw redirect({ to: '/companies' })
    const path = inAppPath(destination.url)
    if (path) throw redirect({ href: path })
    window.location.assign(destination.url)
  },
})
