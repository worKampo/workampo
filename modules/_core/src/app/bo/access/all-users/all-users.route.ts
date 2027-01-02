import { type AnyRoute, createLazyRoute, createRoute } from '@tanstack/react-router'
import { loadTexts } from '../../../web/_shared/i18n/i18n'

// Usuarios, inside the backoffice's menu: `parent` is the route behind the session. With the list its address asks for.
export const usersRoute = (parent: AnyRoute) =>
  createRoute({
    getParentRoute: () => parent,
    path: '/users',
    staticData: {
      help: 'bo/users',
      loading: { title: 'backoffice:users.title', list: 'table' },
      drawers: [{ param: 'user' }],
    },
    loader: async ({ context, location, cause }) => {
      if (cause === 'stay') return
      await Promise.all([
        loadTexts('lists', 'limits'),
        import('./users/users.loader').then(({ loadUsers }) => loadUsers(context, location.search)),
      ])
    },
  }).lazy(() =>
    import('./users/users.page').then(({ UsersPage }) =>
      createLazyRoute('/users')({ component: UsersPage }),
    ),
  )
