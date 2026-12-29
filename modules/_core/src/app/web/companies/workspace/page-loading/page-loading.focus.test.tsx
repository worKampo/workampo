// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
import { cleanup, configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { initI18n } from '../../../_shared/i18n/i18n'
import { renderApp } from '../../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../../_shared/testing/_shared/warm-app'
import { teamApi } from '../team/team.page.test-support'
import { HOME } from '../workspace.route.test-support'

// Ticket #167: going to another page moves the focus to its title.

configure({ asyncUtilTimeout: 5000 })

warmAppBeforeAll()

beforeEach(async () => {
  await initI18n(['es-ES'])
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const title = (name: string) => screen.findByRole('heading', { level: 1, name })
const focused = () => document.activeElement
const focusOnTitle = (name: string) =>
  waitFor(() => {
    expect(focused()?.tagName).toBe('H1')
    expect(focused()?.textContent).toBe(name)
  })
// Longer than the frame and the turn the focus waits for.
const settle = () => new Promise((resolve) => setTimeout(resolve, 100))

type Opening = { path: string; name: string; answer?: ReturnType<typeof teamApi> }

async function openPage({ path, name, answer = teamApi() }: Opening) {
  const { router } = renderApp({ path: `/c/northwind${path}`, answer })
  await title(name)

  return { router, go: (to: string) => router.navigate({ href: `/c/northwind${to}` }) }
}

describe('the focus when the page changes', () => {
  it('@id:companies-167-1 a link of the menu leads the focus to the title of the page', async () => {
    await openPage({ path: '/structure', name: 'Estructura' })
    const nav = screen.getAllByRole('navigation')[0] as HTMLElement
    if (!within(nav).queryByRole('link', { name: 'Equipo' }))
      await userEvent.click(within(nav).getByRole('button', { name: 'Empresa' }))

    await userEvent.click(within(nav).getByRole('link', { name: 'Equipo' }))

    await focusOnTitle('Equipo')
  })

  it('@id:companies-167-2 the first load leaves the focus where it is', async () => {
    await openPage({ path: '/team', name: 'Equipo' })
    await settle()

    expect(focused()).toBe(document.body)
    await userEvent.tab()
    expect(focused()).toBe(screen.getByRole('link', { name: 'Saltar al contenido' }))
  })

  it('@id:companies-167-3 a change of the search or the hash alone does not move it', async () => {
    const { go } = await openPage({ path: '', name: HOME })
    await go('/team')
    await focusOnTitle('Equipo')
    const search = await screen.findByRole('searchbox')
    search.focus()

    await go('/team?q=ana')
    await go('/team?q=ana#list')
    await settle()

    expect(focused()).toBe(search)
  })

  it('@id:companies-167-5 a slow page gets the focus on its own title, never on its skeleton', async () => {
    let arrive = () => {}
    const wait = new Promise<void>((resolve) => {
      arrive = resolve
    })
    const answer = teamApi()
    const { go } = await openPage({
      path: '',
      name: HOME,
      answer: async (request) => {
        if (new URL(request.url).pathname.endsWith('/members')) await wait
        return answer(request)
      },
    })

    void go('/team')
    await screen.findByRole('status', { name: 'Cargando' })
    await settle()
    expect(focused()?.tagName).not.toBe('H1')
    arrive()

    await focusOnTitle('Equipo')
    expect(focused()?.isConnected).toBe(true)
  })

  it('@id:companies-167-6 a drawer its address opens keeps the focus', async () => {
    const { go } = await openPage({ path: '', name: HOME })

    await go('/team?member=ana')
    const drawer = await screen.findByRole('dialog')
    await waitFor(() => expect(drawer.contains(focused())).toBe(true))
    await settle()

    expect(drawer.contains(focused())).toBe(true)
  })

  it('@id:companies-167-9 a form keeps the focus on its first field', async () => {
    const { router } = await openPage({ path: '', name: HOME })

    await router.navigate({ href: '/companies/new' })
    const field = await screen.findByLabelText('Nombre de la empresa')
    await waitFor(() => expect(focused()).toBe(field))
    await settle()

    expect(focused()).toBe(field)
  })

  it('@id:companies-167-7 Back does the same as a link, and asks for no scroll', async () => {
    const { router, go } = await openPage({ path: '/structure', name: 'Estructura' })
    await go('/team')
    await focusOnTitle('Equipo')
    const focus = vi.spyOn(HTMLElement.prototype, 'focus')

    router.history.back()

    await focusOnTitle('Estructura')
    expect(focus).toHaveBeenLastCalledWith({ preventScroll: true })
  })
})
