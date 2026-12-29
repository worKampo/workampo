import { type AnyRoute, createBrowserHistory, createRoute } from '@tanstack/react-router'
import { render, screen } from '@testing-library/react'
import { Page } from '@workampo/ui/layout'
import { expect } from 'vitest'
import { createApiClient } from '#app/use-cases/_shared/api-client'
import { createQueryClient } from '#app/use-cases/_shared/query-client/query-client'
import { coreMenu } from '../../../menu'
import { AppProviders } from '../../app-providers'
import { RouteDrawer, useRouteDrawer } from '../../drawer/route-drawer/route-drawer'
import { memberApi, type PageMeta, renderRoutes } from '../../help/help.test-support'
import { createVersionWatch } from '../../new-version/version-watch/version-watch'
import { watchedFetch } from '../../new-version/watched-fetch/watched-fetch'
import { createAppRouter } from '../../router/_shared/create-app-router'
import { rootRoute } from '../../router/_shared/root-route'
import { manualTimers, memoryStorage, recordingLocation } from './render-app'

// Ticket #369: the drawer in the URL, tested on a page of the route-drawer tests.

export const PAGE = '/c/northwind/ajustes'
const TITLE = 'Ficha de prueba'
export const ITEM = { drawers: [{ param: 'item' }] } satisfies PageMeta
export const dialog = () => screen.findByRole('dialog', { name: TITLE })
export const noDialog = () => expect(screen.queryByRole('dialog')).toBeNull()
// The drawer's own help link, apart from the page's («?» beside the h1).
export const drawerHelp = (within_: HTMLElement) =>
  within_.querySelector<HTMLAnchorElement>('a[href^="/docs/"]')

// A page that opens the drawer `?<param>=` and shows the value it was opened with.
function pageRoutes({
  staticData = ITEM,
  param = 'item',
  dirty = false,
  bar = false,
  barLabels,
  type,
  readOnly,
}: {
  path: string
  staticData?: PageMeta
  param?: string
  dirty?: boolean
  bar?: boolean | string // a string: the id of the form the bar submits
  barLabels?: { cancel?: string; save?: string }
  type?: 'record' | 'form'
  readOnly?: boolean
  helpPublished?: boolean
}) {
  function TestPage() {
    const drawer = useRouteDrawer(param)
    return (
      <Page title="Página de prueba">
        <button type="button" onClick={() => drawer.open(7)}>
          Abrir 7
        </button>
        <button type="button" onClick={() => drawer.open('ñandú 日本')}>
          Abrir unicode
        </button>
        <RouteDrawer
          param={param}
          title={TITLE}
          dirty={dirty}
          {...(type && { type })}
          {...(bar && {
            saveBar: {
              ...(typeof bar === 'string' ? { form: bar } : { onSave: () => {} }),
              ...(barLabels && { labels: barLabels }),
            },
          })}
          {...(readOnly !== undefined && { readOnly })}
          footer={
            <button type="button" data-drawer-close>
              Cancelar
            </button>
          }
        >
          <p>{`valor: ${drawer.value}`}</p>
          <p>{`tipo: ${typeof drawer.value}`}</p>
        </RouteDrawer>
      </Page>
    )
  }
  const route = createRoute({
    getParentRoute: () => rootRoute,
    path: '/c/$slug/ajustes',
    staticData,
    component: TestPage,
  })

  return rootRoute.addChildren([route])
}

export function openPage(options: Parameters<typeof pageRoutes>[0]) {
  const { path, helpPublished = true } = options
  return renderRoutes({ routeTree: pageRoutes(options), path, helpPublished })
}

// The same app over the browser's history, so `window.location` follows the router (useCopy reads it).
export function openPageInBrowser(options: Parameters<typeof pageRoutes>[0]) {
  window.history.replaceState(null, '', options.path)
  const versionWatch = createVersionWatch({
    ownVersion: 'test',
    ownBuildDate: undefined,
    timers: manualTimers().timers,
  })
  const apiClient = createApiClient({
    baseUrl: 'https://app.test',
    clientVersion: 'test',
    fetch: watchedFetch(async (input, init) => memberApi(new Request(input, init)), versionWatch),
  })
  const queryClient = createQueryClient()
  const router = createAppRouter({
    routeTree: pageRoutes(options) as AnyRoute,
    context: {
      queryClient,
      apiClient,
      versionWatch,
      menu: [coreMenu],
      newsPublished: true,
      legalPublished: [],
      browser: { location: recordingLocation().location, storage: memoryStorage() },
      helpPublished: true,
    },
    history: createBrowserHistory(),
  })
  render(<AppProviders queryClient={queryClient} apiClient={apiClient} router={router} />)

  return { router }
}
