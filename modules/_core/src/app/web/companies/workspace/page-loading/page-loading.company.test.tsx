// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}

import type { AnyRoute } from '@tanstack/react-router'
import { cleanup, configure, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { initI18n } from '../../../_shared/i18n/i18n'
import { PageLoading } from '../../../_shared/router/page-loading/page-loading.routes'
import { homeOf } from '../../../_shared/testing/_shared/home-of'
import { renderApp } from '../../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../../_shared/testing/_shared/warm-app'
import { teamApi } from '../team/team.page.test-support'
import { workspaceRoute } from '../workspace.route'
import { switcherApi } from '../workspace.route.switcher.test-support'
import { HOME } from '../workspace.route.test-support'

// Ticket #718: going from one page of the company to another, the menu stays and only the content waits.

const texts = vi.hoisted(() => ({ wait: undefined as Promise<void> | undefined }))
vi.mock('#i18n/load-namespace', async (original) => {
  const real = await original<typeof import('#i18n/load-namespace')>()
  return {
    loadNamespace: async (request: { language: string; namespace: string }) => {
      await texts.wait
      return real.loadNamespace(request)
    },
  }
})

configure({ asyncUtilTimeout: 5000 })

warmAppBeforeAll()

beforeEach(async () => {
  texts.wait = undefined
  await initI18n(['es-ES'])
})

afterEach(cleanup)

type Answer = (request: Request) => Response | Promise<Response>

function gate() {
  let open = () => {}
  const wait = new Promise<void>((resolve) => {
    open = resolve
  })

  return { wait, open: () => open() }
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const loading = () => screen.queryByRole('status', { name: 'Cargando' })
const menu = () => screen.getAllByRole('navigation')[0] as HTMLElement

// The data of the pages waits for `wait`; the company and the person do not.
const heldData =
  (wait: () => Promise<void> | undefined, answer: Answer = teamApi()): Answer =>
  async (request) => {
    if (/\/(units|members)$/.test(new URL(request.url).pathname)) await wait()

    return answer(request)
  }

async function openHome(answer: Answer) {
  const { router } = renderApp({ path: '/c/northwind', answer })
  await screen.findByText(HOME)
  const go = (path: string) => void router.navigate({ href: `/c/northwind${path}` })

  return { router, go, nav: menu() }
}

// Every «Cargando» that was on screen, even for one frame.
function watchLoading() {
  const seen = { any: false }
  const observer = new MutationObserver(() => {
    if (loading()) seen.any = true
  })
  observer.observe(document.body, { childList: true, subtree: true })

  return { seen, stop: () => observer.disconnect() }
}

describe('changing page inside a company', () => {
  it('@id:companies-718-3 a page that comes quickly shows no loading at all', async () => {
    const { go, nav } = await openHome(teamApi())
    const { seen, stop } = watchLoading()

    go('/structure')

    expect(await screen.findByRole('heading', { level: 1, name: 'Estructura' })).toBeTruthy()
    stop()
    expect(seen.any).toBe(false)
    expect(menu()).toBe(nav)
  })

  it('@id:companies-718-4 slow data: the page before stays, then the skeleton of the new one with its title, and the menu never moves', async () => {
    const { wait, open } = gate()
    const { go, nav } = await openHome(heldData(() => wait))

    go('/team')
    await pause(150)
    expect(screen.getByText(HOME)).toBeTruthy()
    expect(loading()).toBeNull()

    const region = await screen.findByRole('status', { name: 'Cargando' })
    expect(region.getAttribute('aria-busy')).toBe('true')
    // The router already waited: its blocks are there from the first moment.
    expect(region.querySelector('[data-slot="skeleton"]')).toBeTruthy()
    expect(within(screen.getByRole('main')).getByRole('heading', { name: 'Equipo' })).toBeTruthy()
    // React keeps the page before, hidden, until the new one is there.
    expect(screen.queryByRole('heading', { name: HOME })).toBeNull()
    expect(menu()).toBe(nav)
    open()

    expect(await screen.findByText('Lucía')).toBeTruthy()
    expect(loading()).toBeNull()
    expect(menu()).toBe(nav)
  })

  it('@id:companies-718-5 slow texts wait in the content too, never over the menu', async () => {
    const { wait, open } = gate()
    const { go, nav } = await openHome(teamApi())
    texts.wait = wait

    go('/team')

    const region = await screen.findByRole('status', { name: 'Cargando' })
    expect(screen.getByRole('main').contains(region)).toBe(true)
    expect(menu()).toBe(nav)
    open()
    expect(await screen.findByText('Lucía')).toBeTruthy()
    expect(menu()).toBe(nav)
  })

  it('@id:companies-718-6 a page opened before comes at once, with no skeleton', async () => {
    let wait: Promise<void> | undefined
    const { go } = await openHome(heldData(() => wait))
    go('/structure')
    await screen.findByRole('link', { name: 'Sede Norte' })
    go('')
    await screen.findByText(HOME)
    wait = gate().wait
    const { seen, stop } = watchLoading()

    go('/structure')

    expect(await screen.findByRole('link', { name: 'Sede Norte' }, { timeout: 250 })).toBeTruthy()
    await pause(400)
    stop()
    expect(seen.any).toBe(false)
  })

  it('@id:companies-718-7 data that fails after the skeleton says so in the content, with the menu in its place', async () => {
    const { wait, open } = gate()
    const answer = teamApi({
      units: () => Response.json({ error: { code: 'api.unknown' } }, { status: 403 }),
    })
    const { go, nav } = await openHome(heldData(() => wait, answer))

    go('/structure')
    await screen.findByRole('status', { name: 'Cargando' })
    open()

    expect(await screen.findByText('No se ha podido cargar la estructura.')).toBeTruthy()
    expect(loading()).toBeNull()
    expect(menu()).toBe(nav)
  })

  it('@id:companies-718-8 entering by the address of a page, the whole screen waits only until there is a menu', async () => {
    const { wait, open } = gate()
    const answer = teamApi()
    renderApp({
      path: '/c/northwind/team',
      answer: async (request) => {
        if (new URL(request.url).pathname === '/api/t/northwind/') await wait

        return answer(request)
      },
    })

    await screen.findByRole('status', { name: 'Cargando' })
    expect(screen.queryByRole('navigation')).toBeNull()
    expect(screen.queryByRole('main')).toBeNull()
    open()

    expect(await screen.findByText('Lucía')).toBeTruthy()
    expect(menu()).toBeTruthy()
    expect(loading()).toBeNull()
  })

  it('@id:companies-718-9 searching in a list keeps its rows, with no skeleton', async () => {
    let wait: Promise<void> | undefined
    const { go } = await openHome(heldData(() => wait))
    go('/team')
    await screen.findByText('Lucía')
    wait = gate().wait
    const { seen, stop } = watchLoading()

    await userEvent.type(screen.getByRole('searchbox'), 'ana')
    await pause(700)

    stop()
    expect(seen.any).toBe(false)
    expect(screen.getByText('Lucía')).toBeTruthy()
  })

  it('@id:companies-718-11 changing to another company that is slow, the whole screen waits, without the menu of the one before', async () => {
    const { wait, open } = gate()
    const answer = switcherApi()
    const { router } = await openHome(async (request) => {
      if (new URL(request.url).pathname === '/api/t/clinica-norte/') await wait

      return answer(request)
    })

    void router.navigate({ href: '/c/clinica-norte' })

    const loader = await screen.findByRole('status', { name: 'Cargando' })
    expect(loader.closest('main')).toBeNull()
    expect(screen.queryByRole('navigation')).toBeNull()
    expect(screen.queryByRole('button', { name: /Northwind Logistics/ })).toBeNull()
    open()

    expect(await homeOf('Clínica Norte')).toBeTruthy()
    expect(menu()).toBeTruthy()
    expect(loading()).toBeNull()
  })
})

// The rule holds for the pages to come: one added without its own wait would cover the menu again.
it('every page inside a company waits in the content area', () => {
  const inside = (route: AnyRoute): AnyRoute[] =>
    Object.values((route.children ?? {}) as Record<string, AnyRoute>).flatMap((child) => [
      child,
      ...inside(child),
    ])

  const pages = inside(workspaceRoute)
  expect(pages.length).toBeGreaterThan(0)
  for (const page of pages) expect(page.options.pendingComponent, page.path).toBe(PageLoading)
})
