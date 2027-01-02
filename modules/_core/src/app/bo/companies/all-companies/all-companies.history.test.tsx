// @vitest-environment-options {"jsdom":{"url":"https://bo.test/"}}

import { cleanup, configure, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../../web/_shared/i18n/i18n'
import { renderBackoffice } from '../../_shared/testing/_shared/render-backoffice'

// The first visit downloads the lazy screen and its texts; under a busy check that is slow.
configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

afterEach(cleanup)

const company = {
  id: 'c1',
  altKey: 'NW1',
  name: 'Northwind',
  slug: 'northwind',
  state: 'active',
  createdAt: '2026-10-28T10:00:00.000Z',
  owner: null,
}

const entry = {
  createdAt: '2026-11-02T10:00:00.000Z',
  area: 'core.company',
  target: { type: 'company', id: 'c1', name: 'Northwind' },
  changes: [],
  consequences: [],
  units: [],
  undoes: null,
  staff: null,
  setting: null,
}
const support = { type: 'support' }
const member = { type: 'member', id: 'u3', userId: 'u3', name: 'Bea', state: 'active' }
const entries = [
  {
    ...entry,
    id: 'h1',
    action: 'core.settings.changed',
    actor: support,
    staff: { by: 'Nora', reason: 'Abren sede' },
    setting: { key: 'core.max-people', step: { kind: 'changed', before: 5, after: 10 } },
  },
  {
    ...entry,
    id: 'h2',
    action: 'core.settings.exception_created',
    actor: support,
    target: member,
    staff: { by: 'Nora', reason: 'Lo pidió' },
    setting: { key: 'core.max-views', step: { kind: 'created', after: null } },
  },
  {
    ...entry,
    id: 'h3',
    action: 'core.company.renamed',
    actor: { type: 'person', userId: 'u1', name: 'Lucía Ortega', state: 'active' },
  },
]

function openHistory(history: Response) {
  renderBackoffice({
    path: '/companies?company=NW1&pane=history',
    answer: (request) => {
      const { pathname } = new URL(request.url)
      if (pathname === '/api/me')
        return Response.json({ id: 's1', email: 'ana@example.com', name: 'Ana', role: 'support' })
      if (pathname === '/api/companies')
        return Response.json({ items: [{ ...company, people: 0 }], total: 1, counts: {} })
      if (pathname === '/api/companies/NW1')
        return Response.json({ ...company, language: null, people: [] })
      if (pathname === '/api/companies/c1/history') return history.clone()
      if (pathname === '/api/companies/c1/limits') return Response.json({ items: [] })

      return Response.json({ status: 404 }, { status: 404 })
    },
  })
}

describe('Empresas › Historial', () => {
  it('@id:companies-851-4 tells together what its people and support did, and who of the team and why', async () => {
    openHistory(Response.json({ items: entries }))

    const list = await screen.findByRole('list', { name: 'Historial' })
    const [limit, personal, renamed] = within(list).getAllByRole('listitem')

    expect(limit?.textContent).toContain('Personas por empresa · Pasó de 5 a 10.')
    expect(limit?.textContent).toMatch(/Nora · Soporte de .+ · Motivo: Abren sede/)
    expect(personal?.textContent).toContain('· Bea · Creó la excepción: sin límite.')
    expect(renamed?.textContent).toContain('Cambió el nombre de la empresa · La empresa')
    expect(renamed?.textContent).toContain('Lucía Ortega')
    expect(renamed?.textContent).not.toContain('Motivo')
  })

  it('shows five, and the rest on asking', async () => {
    const items = Array.from({ length: 7 }, (_, index) => ({ ...entries[2], id: `h${index}` }))
    openHistory(Response.json({ items }))
    const list = await screen.findByRole('list', { name: 'Historial' })
    expect(within(list).getAllByRole('listitem')).toHaveLength(5)

    await userEvent.click(screen.getByRole('button', { name: 'Ver 2 más' }))

    expect(within(list).getAllByRole('listitem')).toHaveLength(7)
  })

  it('with nothing yet, or when it does not load, it says so', async () => {
    openHistory(Response.json({ items: [] }))
    expect(await screen.findByText('Todavía no ha pasado nada.')).toBeTruthy()
    cleanup()

    openHistory(Response.json({ status: 400, code: 'x.y' }, { status: 400 }))
    expect(await screen.findByText('No se ha podido cargar el historial.')).toBeTruthy()
  })
})
