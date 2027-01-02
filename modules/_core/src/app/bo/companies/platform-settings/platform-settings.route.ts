import { type AnyRoute, createLazyRoute, createRoute } from '@tanstack/react-router'
import { loadTexts } from '../../../web/_shared/i18n/i18n'

// Configuración, inside the backoffice's menu: `parent` is the route behind the session. With the list its address asks for.
export const settingsRoute = (parent: AnyRoute) =>
  createRoute({
    getParentRoute: () => parent,
    path: '/settings',
    staticData: {
      help: 'bo/settings',
      loading: { title: 'backoffice:platform_settings.title', list: 'table' },
      drawers: [{ param: 'setting' }, { param: 'new', link: false }],
    },
    loader: async ({ context, location, cause }) => {
      if (cause === 'stay') return
      await Promise.all([
        loadTexts('lists', 'limits'),
        import('./settings/settings.loader').then(({ loadSettings }) =>
          loadSettings(context, location.search),
        ),
      ])
    },
  }).lazy(() =>
    import('./settings/settings.page').then(({ SettingsPage }) =>
      createLazyRoute('/settings')({ component: SettingsPage }),
    ),
  )
