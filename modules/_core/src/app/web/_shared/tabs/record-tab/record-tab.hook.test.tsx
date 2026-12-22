import { createRoute } from '@tanstack/react-router'
import { cleanup, configure, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Page } from '@workampo/ui/layout'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { renderRoutes } from '../../help/help.test-support'
import { initI18n } from '../../i18n/i18n'
import { rootRoute } from '../../router/_shared/root-route'
import { useRecordTab } from './record-tab.hook'

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

afterEach(cleanup)

// A page whose record has the tabs «general» (the default) and, where the reader may see it, «access».
function openRecord(path: string, { access = true } = {}) {
  function Record() {
    const [tab, setTab] = useRecordTab(access ? ['general', 'access'] : ['general'])
    return (
      <Page title="Ficha de prueba">
        <p>{`pestaña: ${tab}`}</p>
        <button type="button" onClick={() => setTab('access')}>
          Accesos
        </button>
        <button type="button" onClick={() => setTab('general')}>
          General
        </button>
      </Page>
    )
  }
  const route = createRoute({ getParentRoute: () => rootRoute, path: '/fichas', component: Record })

  return renderRoutes({ routeTree: rootRoute.addChildren([route]), path })
}

const tabShown = (name: string) => screen.findByText(`pestaña: ${name}`)

describe('useRecordTab', () => {
  it('@id:companies-359-4 E4 opens the first tab with no tab in the URL', async () => {
    openRecord('/fichas?unit=3')

    expect(await tabShown('general')).toBeTruthy()
  })

  it('@id:companies-359-4 E4 the tab of the link opens, and it stays when another record opens', async () => {
    const { router } = openRecord('/fichas?unit=3&pane=access')
    expect(await tabShown('access')).toBeTruthy()

    await router.navigate({ to: '.', search: ((p: object) => ({ ...p, unit: 4 })) as never })

    expect(await tabShown('access')).toBeTruthy()
    expect(router.state.location.search).toEqual({ unit: 4, pane: 'access' })
  })

  it('@id:companies-359-4 E4 a tab the reader cannot see falls back to the first', async () => {
    openRecord('/fichas?unit=3&pane=access', { access: false })

    expect(await tabShown('general')).toBeTruthy()
  })

  it('@id:companies-359-4 E4 choosing a tab replaces the entry; the first one leaves the URL', async () => {
    const user = userEvent.setup()
    const { router } = openRecord('/fichas?unit=3')
    await tabShown('general')
    const before = router.history.length

    await user.click(screen.getByRole('button', { name: 'Accesos' }))
    await waitFor(() => expect(router.state.location.search).toEqual({ unit: 3, pane: 'access' }))
    expect(router.history.length).toBe(before)

    await user.click(screen.getByRole('button', { name: 'General' }))
    await waitFor(() => expect(router.state.location.search).toEqual({ unit: 3 }))
  })
})
