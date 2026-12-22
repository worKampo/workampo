// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
import { cleanup, configure, screen } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../_shared/i18n/i18n'
import { renderApp } from '../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../_shared/testing/_shared/warm-app'
import { shellApi } from './workspace.route.test-support'

// Ticket #73, E20: a member whose every unit of access was deactivated is refused with `companies.no_access` and
// the name of the company; any page of the company shows the same card page and leaves it.

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(cleanup)

const noAccess = () =>
  new Response(
    JSON.stringify({
      type: 'about:blank',
      status: 403,
      code: 'companies.no_access',
      company: 'Northwind Logistics',
    }),
    { status: 403, headers: { 'Content-Type': 'application/problem+json' } },
  )

describe('a company with no access left', () => {
  it.each(['/c/northwind', '/c/northwind/structure'])(
    '@id:companies-73-20 %s says «Ya no tienes acceso en Northwind Logistics» and goes to the companies',
    async (path) => {
      renderApp({ path, answer: shellApi({ context: noAccess }) })

      expect(
        await screen.findByRole('heading', {
          level: 1,
          name: 'Ya no tienes acceso en Northwind Logistics',
        }),
      ).toBeTruthy()
      expect(
        screen.getByText(
          'Sigues en la empresa, pero ya no tienes acceso en ninguna unidad activa.',
        ),
      ).toBeTruthy()
      expect(screen.getByRole('link', { name: 'Ir a mis empresas' }).getAttribute('href')).toBe(
        '/companies',
      )
    },
  )
})
