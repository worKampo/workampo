// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
import { cleanup, configure, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../_shared/i18n/i18n'
import { renderApp } from '../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../_shared/testing/_shared/warm-app'
import { shellApi } from './workspace.route.test-support'

// Ticket #73, E20: the company is open and an admin turns off the person's last unit meanwhile.

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(cleanup)

const refusal = (code: string) =>
  new Response(
    JSON.stringify({ type: 'about:blank', status: 403, code, company: 'Northwind Logistics' }),
    { status: 403, headers: { 'Content-Type': 'application/problem+json' } },
  )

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

describe('a company open when its access goes off', () => {
  it('@id:companies-73-20 shows «Ya no tienes acceso» when a query of the company answers companies.no_access', async () => {
    const server = api('companies.no_access', { refuseContext: true })
    const { queryClient } = renderApp({ path: '/c/northwind/structure', answer: server.answer })
    await screen.findByRole('heading', { level: 1, name: 'Estructura' })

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
    await new Promise((resolve) => setTimeout(resolve, 1000))

    // The router's own read and at most one more: the units refused by the page's loader reload nothing.
    expect(server.calls.context).toBeLessThanOrEqual(2)
    expect(screen.getByRole('link', { name: 'Ir a mis empresas' })).toBeTruthy()
  })

  it('@id:companies-103-6 a 403 with another code still only toasts', async () => {
    const server = api('api.forbidden')
    const { queryClient } = renderApp({ path: '/c/northwind/structure', answer: server.answer })
    await screen.findByRole('heading', { level: 1, name: 'Estructura' })
    await userEvent.click(document.body)

    server.refuse()
    void queryClient.invalidateQueries({ queryKey: ['companies', 'units'] })
    await new Promise((resolve) => setTimeout(resolve, 300))

    await waitFor(() => expect(screen.queryByText(/Ya no tienes acceso en/)).toBeNull())
    expect(screen.getByRole('heading', { level: 1, name: 'Estructura' })).toBeTruthy()
  })
})
