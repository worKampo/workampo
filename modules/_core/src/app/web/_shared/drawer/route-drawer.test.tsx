import { type AnyRoute, createBrowserHistory, createRoute } from '@tanstack/react-router'
import {
  cleanup,
  configure,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Page } from '@workampo/ui/layout'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { createApiClient } from '#app/use-cases/_shared/api-client'
import { createQueryClient } from '#app/use-cases/_shared/query-client'
import { coreMenu } from '../../menu'
import { stubClipboard } from '../copy/copy.test-support'
import {
  COPY_LABEL,
  HELP_LABEL,
  memberApi,
  type PageMeta,
  renderRoutes,
} from '../help/help.test-support'
import { initI18n } from '../i18n/i18n'
import { createVersionWatch } from '../new-version/version-watch'
import { watchedFetch } from '../new-version/watched-fetch'
import { AppProviders } from '../providers/app-providers'
import { createAppRouter } from '../router/create-app-router'
import { rootRoute } from '../router/root-route'
import { manualTimers, memoryStorage, recordingLocation } from '../testing/render-app'
import { RouteDrawer, useRouteDrawer } from './route-drawer'

// Ticket #369: the drawer in the URL, tested on a page of this file.

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

afterEach(() => {
  cleanup()
  window.history.replaceState(null, '', '/')
})

const PAGE = '/c/northwind/ajustes'
const TITLE = 'Ficha de prueba'
const ITEM = { drawers: [{ param: 'item' }] } satisfies PageMeta
const dialog = () => screen.findByRole('dialog', { name: TITLE })
const noDialog = () => expect(screen.queryByRole('dialog')).toBeNull()
// The drawer's own help link, apart from the page's («?» beside the h1).
const drawerHelp = (within_: HTMLElement) =>
  within_.querySelector<HTMLAnchorElement>('a[href^="/docs/"]')

// A page that opens the drawer `?<param>=` and shows the value it was opened with.
function pageRoutes({
  staticData = ITEM,
  param = 'item',
  dirty = false,
  bar = false,
  type,
  readOnly,
}: {
  path: string
  staticData?: PageMeta
  param?: string
  dirty?: boolean
  bar?: boolean | string // a string: the id of the form the bar submits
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
          {...(bar && { saveBar: typeof bar === 'string' ? { form: bar } : { onSave: () => {} } })}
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

function openPage(options: Parameters<typeof pageRoutes>[0]) {
  const { path, helpPublished = true } = options
  return renderRoutes({ routeTree: pageRoutes(options), path, helpPublished })
}

// The same app over the browser's history, so `window.location` follows the router (useCopy reads it).
function openPageInBrowser(options: Parameters<typeof pageRoutes>[0]) {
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
      browser: { location: recordingLocation().location, storage: memoryStorage() },
      helpPublished: true,
    },
    history: createBrowserHistory(),
  })
  render(<AppProviders queryClient={queryClient} apiClient={apiClient} router={router} />)

  return { router }
}

describe('the drawer in the URL', () => {
  it('@id:companies-369-5 E5 a link with ?item=7 opens the page with the drawer open, value «7» as a string', async () => {
    openPage({ path: `${PAGE}?item=7` })

    const open = await dialog()

    expect(within(open).getByText('valor: 7')).toBeTruthy()
    expect(within(open).getByText('tipo: string')).toBeTruthy()
    expect(screen.getByRole('heading', { level: 1, name: 'Página de prueba' })).toBeTruthy()
  })

  it('@id:companies-369-5 E5 without the param in the URL the drawer is closed, and the value is undefined', async () => {
    openPage({ path: PAGE })

    await screen.findByRole('heading', { level: 1, name: 'Página de prueba' })

    noDialog()
  })

  it('@id:companies-369-5 E5 open puts ?item=7 in the URL, as a new history entry', async () => {
    const user = userEvent.setup()
    const { router } = openPage({ path: PAGE })
    await screen.findByRole('heading', { level: 1, name: 'Página de prueba' })
    const before = router.history.length

    await user.click(screen.getByRole('button', { name: 'Abrir 7' }))

    expect(await dialog()).toBeTruthy()
    await waitFor(() => expect(router.state.location.href).toBe(`${PAGE}?item=7`))
    expect(router.history.length).toBe(before + 1)
  })

  it('@id:companies-369-5 E5 another record in the URL while asking to discard drops the question', async () => {
    const user = userEvent.setup()
    const { router } = openPage({ path: `${PAGE}?item=7`, dirty: true })
    await user.click(within(await dialog()).getByRole('button', { name: 'Cancelar' }))
    expect(await screen.findByRole('alertdialog')).toBeTruthy()

    router.history.push(`${PAGE}?item=8`)

    // Another drawer: the one asked about is gone.
    expect(await screen.findByText('valor: 8')).toBeTruthy()
    expect(screen.queryByRole('alertdialog')).toBeNull()
  })

  it('@id:companies-369-5 E5 a value in unicode and with spaces survives the URL', async () => {
    const user = userEvent.setup()
    openPage({ path: PAGE })
    await screen.findByRole('heading', { level: 1, name: 'Página de prueba' })

    await user.click(screen.getByRole('button', { name: 'Abrir unicode' }))

    expect(await within(await dialog()).findByText('valor: ñandú 日本')).toBeTruthy()
  })

  it('@id:companies-369-5 E5 «Cerrar» removes the param and keeps the rest of the search', async () => {
    const user = userEvent.setup()
    const { router } = openPage({ path: `${PAGE}?q=%C3%B1and%C3%BA&item=7` })
    const open = await dialog()

    await user.click(within(open).getByRole('button', { name: 'Cerrar' }))

    await waitFor(() => noDialog())
    expect(router.state.location.search).toEqual({ q: 'ñandú' })
  })

  it('@id:companies-369-5 E5 «Cancelar» of the footer and Esc close it the same way', async () => {
    const user = userEvent.setup()
    const { router } = openPage({ path: `${PAGE}?item=7` })
    await user.click(within(await dialog()).getByRole('button', { name: 'Cancelar' }))
    await waitFor(() => noDialog())
    expect(router.state.location.href).toBe(PAGE)

    await user.click(screen.getByRole('button', { name: 'Abrir 7' }))
    fireEvent(await dialog(), new Event('cancel', { cancelable: true }))

    await waitFor(() => noDialog())
    expect(router.state.location.href).toBe(PAGE)
  })

  it('@id:companies-369-5 E5 «atrás» closes it, and «adelante» opens it again', async () => {
    const user = userEvent.setup()
    const { router } = openPage({ path: PAGE })
    await screen.findByRole('heading', { level: 1, name: 'Página de prueba' })
    await user.click(screen.getByRole('button', { name: 'Abrir 7' }))
    await dialog()

    router.history.back()
    await waitFor(() => noDialog())
    router.history.forward()

    expect(await dialog()).toBeTruthy()
  })

  it('Drawer E3 a dirty drawer asks before the param leaves the URL: «Seguir editando» keeps it, «Descartar» closes it', async () => {
    const user = userEvent.setup()
    const { router } = openPage({ path: `${PAGE}?item=7`, dirty: true })
    await user.click(within(await dialog()).getByRole('button', { name: 'Cerrar' }))
    const ask = await screen.findByRole('alertdialog', { name: '¿Descartar los cambios?' })

    await user.click(within(ask).getByRole('button', { name: 'Seguir editando' }))

    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(router.state.location.href).toBe(`${PAGE}?item=7`)
    await user.click(within(await dialog()).getByRole('button', { name: 'Cerrar' }))
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Descartar' }),
    )

    await waitFor(() => noDialog())
    expect(router.state.location.href).toBe(PAGE)
  })

  it('@id:companies-369-5 E5 the copy button of the drawer copies its link and says «Enlace copiado»', async () => {
    const user = userEvent.setup()
    openPageInBrowser({ path: `${PAGE}?item=7` })
    const writeText = stubClipboard('allow')

    await user.click(within(await dialog()).getByRole('button', { name: COPY_LABEL }))

    expect(writeText).toHaveBeenCalledExactlyOnceWith(`${window.location.origin}${PAGE}?item=7`)
    expect(await screen.findByText('Enlace copiado')).toBeTruthy()
  })
})

describe('the help and the link of the drawer', () => {
  it('@id:companies-369-6 E6 the «?» of a declared drawer goes to /docs/<page key>/item, and the page keeps its own', async () => {
    openPage({ path: `${PAGE}?item=7` })
    const open = await dialog()

    expect(drawerHelp(open)?.getAttribute('href')).toBe('/docs/ajustes/item')
    expect(drawerHelp(open)?.getAttribute('target')).toBe('_blank')
    expect(screen.getByRole('link', { name: HELP_LABEL }).getAttribute('href')).toBe(
      '/docs/ajustes',
    )
    expect(within(open).getByRole('button', { name: COPY_LABEL })).toBeTruthy()
  })

  it('@id:companies-369-6 E6 on a page with tabs the key carries the tab of the URL', async () => {
    openPage({
      path: `${PAGE}?tab=avanzado&item=7`,
      staticData: { tabs: ['general', 'avanzado'], ...ITEM },
    })

    expect(drawerHelp(await dialog())?.getAttribute('href')).toBe('/docs/ajustes/avanzado/item')
  })

  it('@id:companies-369-6 E6 a declared help replaces the key, with its section', async () => {
    openPage({
      path: `${PAGE}?item=7`,
      staticData: { drawers: [{ param: 'item', help: 'home#primeros-pasos' }] },
    })

    expect(drawerHelp(await dialog())?.getAttribute('href')).toBe('/docs/home#primeros-pasos')
  })

  it('@id:companies-369-6 E6 help: false hides the «?» and leaves the copy button', async () => {
    openPage({ path: `${PAGE}?item=7`, staticData: { drawers: [{ param: 'item', help: false }] } })
    const open = await dialog()

    expect(drawerHelp(open)).toBeNull()
    expect(within(open).getByRole('button', { name: COPY_LABEL })).toBeTruthy()
  })

  it('@id:companies-369-6 E6 link: false hides the copy button and leaves the «?»', async () => {
    openPage({ path: `${PAGE}?item=7`, staticData: { drawers: [{ param: 'item', link: false }] } })
    const open = await dialog()

    expect(within(open).queryByRole('button', { name: COPY_LABEL })).toBeNull()
    expect(drawerHelp(open)?.getAttribute('href')).toBe('/docs/ajustes/item')
  })

  it('@id:companies-369-6 E6 a param the route does not declare opens the drawer with no «?»', async () => {
    openPage({ path: `${PAGE}?other=7`, param: 'other' })
    const open = await dialog()

    expect(drawerHelp(open)).toBeNull()
    // Control: the drawer opens and is the same component, it has its close button.
    expect(within(open).getByRole('button', { name: 'Cerrar' })).toBeTruthy()
  })

  it('@id:companies-369-6 E6 a page with no drawers declared at all has no «?» in the drawer either', async () => {
    openPage({ path: `${PAGE}?item=7`, staticData: {} })

    expect(drawerHelp(await dialog())).toBeNull()
  })

  it('@id:companies-369-6 E6 while the help is not published the drawer has no «?», and keeps the copy button', async () => {
    openPage({ path: `${PAGE}?item=7`, helpPublished: false })
    const open = await dialog()

    expect(drawerHelp(open)).toBeNull()
    expect(within(open).getByRole('button', { name: COPY_LABEL })).toBeTruthy()
  })
})

describe('the type and the save bar of the drawer in the URL', () => {
  it('a dirty form passes its type and the docked save bar with the texts of common', async () => {
    openPage({ path: `${PAGE}?item=7`, dirty: true, type: 'form', bar: true })

    const open = await dialog()
    const bar = within(open).getByRole('region', { name: 'Cambios sin guardar' })

    expect(within(bar).getByRole('button', { name: 'Cancelar' })).toBeTruthy()
    expect(within(bar).getByRole('button', { name: 'Guardar cambios' })).toBeTruthy()
  })

  it('a save bar with a form id passes it: the save button submits that form', async () => {
    openPage({ path: `${PAGE}?item=7`, dirty: true, type: 'form', bar: 'alta' })

    const save = within(await dialog()).getByRole('button', { name: 'Guardar cambios' })

    expect([save.getAttribute('type'), save.getAttribute('form')]).toEqual(['submit', 'alta'])
  })

  it('a clean form with a save bar has no foot yet', async () => {
    openPage({ path: `${PAGE}?item=7`, type: 'form', bar: true })

    const open = await dialog()

    expect(within(open).queryByRole('region', { name: 'Cambios sin guardar' })).toBeNull()
    expect(within(open).queryByRole('button', { name: 'Cancelar' })).toBeNull()
  })

  it('a record passes its type and shows no bar, even dirty', async () => {
    openPage({ path: `${PAGE}?item=7`, dirty: true, type: 'record', bar: true })

    const open = await dialog()

    expect(within(open).queryByRole('region', { name: 'Cambios sin guardar' })).toBeNull()
    await waitFor(() =>
      expect(document.activeElement).toBe(within(open).getByRole('heading', { level: 2 })),
    )
  })

  it('a form with no save bar keeps its footer', async () => {
    openPage({ path: `${PAGE}?item=7`, dirty: true, type: 'form' })

    const open = await dialog()

    expect(within(open).getByRole('button', { name: 'Cancelar' })).toBeTruthy()
    expect(within(open).queryByRole('region', { name: 'Cambios sin guardar' })).toBeNull()
  })

  it('readOnly passes through: a dirty read-only form has no bar', async () => {
    openPage({ path: `${PAGE}?item=7`, dirty: true, type: 'form', bar: true, readOnly: true })

    const open = await dialog()

    expect(within(open).queryByRole('region', { name: 'Cambios sin guardar' })).toBeNull()
  })
})
