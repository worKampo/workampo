// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
import { cleanup, configure, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../_shared/i18n/i18n'
import { renderApp } from '../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../_shared/testing/_shared/warm-app'
import { shellApi } from './workspace.route.test-support'

// The company is open and an admin turns off the person's last unit (ticket #73, E20) or removes them from the
// company (#414, E2) meanwhile.

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(cleanup)

const problem = (body: { status: number; code: string; company?: string }) =>
  new Response(JSON.stringify({ type: 'about:blank', ...body }), {
    status: body.status,
    headers: { 'Content-Type': 'application/problem+json' },
  })

const refusal = (code: string) =>
  code === 'companies.not_found'
    ? problem({ status: 404, code })
    : problem({ status: 403, code, company: 'Northwind Logistics' })

// The context answers once, then (like the rest of the company) the refusal; `units` is the page's own read.
function api(code: string, { refuseContext = false, fromStart = false } = {}) {
  const shell = shellApi()
  let refusing = fromStart
  const calls = { context: 0 }
  return {
    calls,
    answer: (request: Request) => {
      const { pathname } = new URL(request.url)
      if (pathname === '/api/t/northwind/') calls.context++
      if (pathname === '/api/t/northwind/units') {
        if (refusing) return refusal(code)
        return Response.json({
          items: [],
          total: 0,
          counts: { active: 0, noAdmin: 0, off: 0, all: 0 },
          kinds: [],
          scope: { manageAnywhere: true, branch: null },
        })
      }
      if (pathname === '/api/t/northwind/' && refusing && refuseContext) return refusal(code)

      return shell(request)
    },
    refuse: () => {
      refusing = true
    },
  }
}

const settle = (ms = 1000) => new Promise((resolve) => setTimeout(resolve, ms))

async function openStructure(server: ReturnType<typeof api>) {
  const { queryClient } = renderApp({ path: '/c/northwind/structure', answer: server.answer })
  await screen.findByRole('heading', { level: 1, name: 'Estructura' })

  return queryClient
}

describe('a company open when its access goes off', () => {
  it('@id:companies-73-20 shows «Ya no tienes acceso» when a query of the company answers companies.no_access', async () => {
    const server = api('companies.no_access', { refuseContext: true })
    const queryClient = await openStructure(server)

    server.refuse()
    void queryClient.invalidateQueries({ queryKey: ['companies', 'units'] })

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Ya no tienes acceso en Northwind Logistics',
      }),
    ).toBeTruthy()
    expect(await screen.findByRole('link', { name: 'Ir a mis empresas' })).toBeTruthy()
  })

  it('@id:companies-73-20 opened afresh with no access left, the page shows once and the routes do not reload in a loop', async () => {
    const server = api('companies.no_access', { refuseContext: true, fromStart: true })
    renderApp({ path: '/c/northwind/structure', answer: server.answer })

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Ya no tienes acceso en Northwind Logistics',
      }),
    ).toBeTruthy()
    await settle()

    // The router's own read and at most one more: the units refused by the page's loader reload nothing.
    expect(server.calls.context).toBeLessThanOrEqual(2)
    expect(screen.getByRole('link', { name: 'Ir a mis empresas' })).toBeTruthy()
  })

  it('@id:companies-103-6 a 403 with another code still only toasts', async () => {
    const server = api('api.forbidden')
    const queryClient = await openStructure(server)
    await userEvent.click(document.body)

    server.refuse()
    void queryClient.invalidateQueries({ queryKey: ['companies', 'units'] })
    await settle(300)

    await waitFor(() => expect(screen.queryByText(/Ya no tienes acceso en/)).toBeNull())
    expect(screen.getByRole('heading', { level: 1, name: 'Estructura' })).toBeTruthy()
  })
})

describe('a company open when the person is removed from it', () => {
  const page = { level: 1, name: 'Ya no estás en Northwind Logistics' }

  it.each([
    ['something of the company', ['companies', 'units']],
    ['the company itself, on coming back to the window', ['companies', 'context']],
  ])(
    '@id:companies-414-2 says «Ya no estás en …» when the app asks for %s',
    async (_, queryKey) => {
      const server = api('companies.not_found', { refuseContext: true })
      const queryClient = await openStructure(server)
      const before = server.calls.context

      server.refuse()
      void queryClient.invalidateQueries({ queryKey })

      expect(await screen.findByRole('heading', page)).toBeTruthy()
      expect(
        screen.getByText(
          'Te han quitado de esta empresa y ya no puedes ver lo que hay en ella. Tu cuenta y tus otras empresas siguen igual.',
        ),
      ).toBeTruthy()
      expect(
        screen.getByText('Si crees que es un error, habla con un administrador de la empresa.'),
      ).toBeTruthy()
      const link = screen.getByRole('link', { name: 'Ir a mis empresas' })
      expect(link.getAttribute('href')).toBe('/companies')

      // It stays, and the loaders do not run in a loop: the check, the loader's read and at most one more.
      await settle()
      expect(screen.getByRole('heading', page)).toBeTruthy()
      expect(server.calls.context - before).toBeLessThanOrEqual(3)
    },
  )

  it('@id:companies-414-2 something missing in the company is not being removed from it', async () => {
    const server = api('companies.not_found')
    const queryClient = await openStructure(server)
    const before = server.calls.context

    server.refuse()
    void queryClient.invalidateQueries({ queryKey: ['companies', 'units'] })
    // The company was asked, and it is still there.
    await waitFor(() => expect(server.calls.context).toBeGreaterThan(before))
    await settle()

    expect(screen.queryByRole('heading', page)).toBeNull()
  })

  it('@id:companies-414-2 opened afresh by someone who is not in it, it is the 404 of any other address', async () => {
    const server = api('companies.not_found', { refuseContext: true, fromStart: true })
    renderApp({ path: '/c/northwind/structure', answer: server.answer })

    expect(await screen.findByRole('heading', { name: 'Página no encontrada' })).toBeTruthy()
    expect(screen.queryByText(/Northwind Logistics/)).toBeNull()
  })
})
