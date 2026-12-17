import { createRoute } from '@tanstack/react-router'
import { cleanup, configure, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Page } from '@workampo/ui/layout'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { loadModule, renderRoutes } from '../help/help.test-support'
import { initI18n } from '../i18n/i18n'
import { rootRoute } from '../router/root-route'

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

afterEach(cleanup)

// Ticket #359 (T5). usePageTab is described by .work/tasks.md; the file does not exist while the tests are first written.
type UsePageTab = () => [tab: string | undefined, setTab: (tab: string) => void]
const files = import.meta.glob('./page-tab.hook.ts')

// A page of the test with the tabs «general» (the default) and «avanzado», which shows the tab it is on.
async function openTabs(path: string, { tabs = true } = {}) {
  const { usePageTab } = await loadModule<{ usePageTab: UsePageTab }>(files)
  function Tabs() {
    const [tab, setTab] = usePageTab()
    return (
      <Page title="Página de prueba">
        <p>{`pestaña: ${tab ?? 'ninguna'}`}</p>
        <button type="button" onClick={() => setTab('general')}>
          General
        </button>
        <button type="button" onClick={() => setTab('avanzado')}>
          Avanzado
        </button>
      </Page>
    )
  }
  const route = createRoute({
    getParentRoute: () => rootRoute,
    path: '/ajustes',
    ...(tabs && { staticData: { tabs: ['general', 'avanzado'] } }),
    component: Tabs,
  })

  return renderRoutes({ routeTree: rootRoute.addChildren([route]), path })
}

const tabShown = (name: string) => screen.findByText(`pestaña: ${name}`)

describe('usePageTab', () => {
  it.fails('@id:companies-359-4 E4 opens the first tab with no tab in the URL', async () => {
    await openTabs('/ajustes')

    expect(await tabShown('general')).toBeTruthy()
  })

  it.fails('@id:companies-359-4 E4 opens «Avanzado» from the copied link, which is what a reload does too', async () => {
    await openTabs('/ajustes?tab=avanzado')

    expect(await tabShown('avanzado')).toBeTruthy()
  })

  it.fails('@id:companies-359-4 E4 choosing «Avanzado» puts it in the URL, replacing the entry, not adding one', async () => {
    const user = userEvent.setup()
    const { router } = await openTabs('/ajustes')
    await tabShown('general')
    const before = router.history.length

    await user.click(screen.getByRole('button', { name: 'Avanzado' }))

    expect(await tabShown('avanzado')).toBeTruthy()
    await waitFor(() => expect(router.state.location.search).toEqual({ tab: 'avanzado' }))
    expect(router.history.length).toBe(before)
  })

  it.fails('@id:companies-359-4 E4 choosing the default tab adds nothing to the URL', async () => {
    const user = userEvent.setup()
    const { router } = await openTabs('/ajustes?tab=avanzado')
    await tabShown('avanzado')

    await user.click(screen.getByRole('button', { name: 'General' }))

    expect(await tabShown('general')).toBeTruthy()
    await waitFor(() => expect(router.state.location.href).toBe('/ajustes'))
    expect(router.state.location.search).toEqual({})
  })

  it.fails('@id:companies-359-4 E4 an invalid tab falls back to the default, whatever it looks like', async () => {
    for (const value of ['nope', '', 'GENERAL', '%E6%97%A5%E6%9C%AC', 'avanzado%20']) {
      await openTabs(`/ajustes?tab=${value}`)

      expect(await tabShown('general')).toBeTruthy()
      cleanup()
    }
  })

  it.fails('@id:companies-359-4 E4 changing the tab keeps the rest of the search of the page', async () => {
    const user = userEvent.setup()
    const { router } = await openTabs('/ajustes?q=%C3%B1and%C3%BA&tab=avanzado')
    await tabShown('avanzado')

    await user.click(screen.getByRole('button', { name: 'General' }))

    await waitFor(() => expect(router.state.location.search).toEqual({ q: 'ñandú' }))
  })

  it.fails('@id:companies-359-4 E4 a page without tabs has no tab, and ?tab= in its URL means nothing', async () => {
    await openTabs('/ajustes?tab=avanzado', { tabs: false })

    expect(await tabShown('ninguna')).toBeTruthy()
  })
})
