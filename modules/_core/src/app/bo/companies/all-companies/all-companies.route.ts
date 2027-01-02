import { type AnyRoute, createLazyRoute, createRoute } from '@tanstack/react-router'
import { loadTexts } from '../../../web/_shared/i18n/i18n'

// Empresas, inside the backoffice's menu: `parent` is the route behind the session. With the list its address asks for.
export const companiesRoute = (parent: AnyRoute) =>
  createRoute({
    getParentRoute: () => parent,
    path: '/companies',
    staticData: {
      help: 'bo/companies',
      loading: { title: 'backoffice:companies.title', list: 'table' },
      drawers: [{ param: 'company' }],
    },
    loader: async ({ context, location, cause }) => {
      if (cause === 'stay') return
      await Promise.all([
        loadTexts('lists', 'limits', 'history'),
        import('./companies/companies.loader').then(({ loadCompanies }) =>
          loadCompanies(context, location.search),
        ),
      ])
    },
  }).lazy(() =>
    import('./companies/companies.page').then(({ CompaniesPage }) =>
      createLazyRoute('/companies')({ component: CompaniesPage }),
    ),
  )
