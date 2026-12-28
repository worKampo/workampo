// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
import { cleanup, configure, screen } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../_shared/i18n/i18n'
import { renderApp } from '../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../_shared/testing/_shared/warm-app'
import { shellApi } from './workspace.route.test-support'

// Ticket #414, E2: the company is open and an admin removes the person meanwhile.

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(cleanup)

const title = 'Ya no estás en Northwind Logistics'

const notFound = () =>
  new Response(JSON.stringify({ type: 'about:blank', status: 404, code: 'companies.not_found' }), {
    status: 404,
    headers: { 'Content-Type': 'application/problem+json' },
  })

// `units` is the page's own read; it can be the only thing missing, or the whole company once the person is out.
function api({ removed = false } = {}) {
  const shell = shellApi()
  const missing = { units: removed, company: removed }
  const calls = { context: 0 }
  return {
    calls,
    missing,
    answer: (request: Request) => {
      const { pathname } = new URL(request.url)
      if (pathname === '/api/t/northwind/') calls.context++
      if (pathname.startsWith('/api/t/northwind/') && missing.company) return notFound()
      if (pathname === '/api/t/northwind/units') {
        if (missing.units) return notFound()
        return Response.json({
          items: [],
          total: 0,
          counts: { active: 0, noAdmin: 0, off: 0, all: 0 },
          kinds: [],
          scope: { manageAnywhere: true, branch: null },
        })
      }

      return shell(request)
    },
  }
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 1000))

async function openStructure(server: ReturnType<typeof api>) {
  const { queryClient } = renderApp({ path: '/c/northwind/structure', answer: server.answer })
  await screen.findByRole('heading', { level: 1, name: 'Estructura' })
  return queryClient
}

describe('a company open when the person is removed from it', () => {
  it.each([
    ['something of the company', ['companies', 'units']],
    ['the company itself, on coming back to the window', ['companies', 'context']],
  ])(
    '@id:companies-414-2 says «Ya no estás en …» when the app asks for %s',
    async (_, queryKey) => {
      const server = api()
      const queryClient = await openStructure(server)
      const before = server.calls.context

      server.missing.company = true
      void queryClient.invalidateQueries({ queryKey })

      expect(await screen.findByRole('heading', { level: 1, name: title })).toBeTruthy()
      expect(
        screen.getByText(
          'Te han quitado de esta empresa y ya no puedes ver lo que hay en ella. Tu cuenta y tus otras empresas siguen igual.',
        ),
      ).toBeTruthy()
      expect(
        screen.getByText('Si crees que es un error, habla con un administrador de la empresa.'),
      ).toBeTruthy()
      expect(screen.getByRole('link', { name: 'Ir a mis empresas' }).getAttribute('href')).toBe(
        '/companies',
      )

      // It stays, and the loaders do not run in a loop: the check, the loader's read and at most one more.
      await settle()
      expect(screen.getByRole('heading', { level: 1, name: title })).toBeTruthy()
      expect(server.calls.context - before).toBeLessThanOrEqual(3)
    },
  )

  it('@id:companies-414-2 something missing in the company is not being removed from it', async () => {
    const server = api()
    const queryClient = await openStructure(server)

    server.missing.units = true
    void queryClient.invalidateQueries({ queryKey: ['companies', 'units'] })
    await settle()

    expect(screen.queryByRole('heading', { name: title })).toBeNull()
  })

  it('@id:companies-414-2 opened afresh by someone who is not in it, it is the 404 of any other address', async () => {
    renderApp({ path: '/c/northwind/structure', answer: api({ removed: true }).answer })

    expect(await screen.findByRole('heading', { name: 'Página no encontrada' })).toBeTruthy()
    expect(screen.queryByText(/Northwind Logistics/)).toBeNull()
  })
})
