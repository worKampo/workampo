// @vitest-environment-options {"jsdom":{"url":"https://bo.test/"}}

import { cleanup, configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../../web/_shared/i18n/i18n'
import { limitsApi } from '../../_shared/limits/limits.test-support'
import { renderBackoffice } from '../../_shared/testing/_shared/render-backoffice'

// The first visit downloads the lazy screen and its texts; under a busy check that is slow.
configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

afterEach(cleanup)

const northwind = {
  id: 'c1',
  altKey: 'NW1',
  name: 'Northwind',
  slug: 'northwind',
  state: 'active',
  people: 1,
  createdAt: '2026-10-28T10:00:00.000Z',
  owner: null,
}

// What a change of its limit, or its removal, leaves in the history of the company.
const historyEntry = ({ path, body }: { path: string; body: unknown }, index: number) => ({
  id: `h${index}`,
  createdAt: '2026-11-02T10:00:00.000Z',
  area: 'core.company',
  action: 'core.settings.changed',
  actor: { type: 'support' },
  target: { type: 'company', id: 'c1', name: 'Northwind' },
  changes: [],
  consequences: [],
  units: [],
  undoes: null,
  staff: { by: 'Ana', reason: (body as { reason: string }).reason },
  setting: {
    key: 'core.max-people',
    step: path.endsWith('/remove')
      ? { kind: 'removed', before: 20 }
      : { kind: 'changed', before: 10, after: 20 },
  },
})

type Limits = Omit<Parameters<typeof limitsApi>[0], 'path' | 'limitKey' | 'owner'>

// The record of Northwind, by its address, with its limit of people.
async function openRecord(options: Limits, pane = '&pane=limits') {
  const limits = limitsApi({
    path: '/api/companies/c1',
    limitKey: 'core.max-people',
    owner: { company: { id: 'c1', name: 'Northwind' }, person: null },
    ...options,
  })
  renderBackoffice({
    path: `/companies?company=NW1${pane}`,
    answer: (request) => {
      const { pathname } = new URL(request.url)
      if (pathname === '/api/me')
        return Response.json({ id: 's1', email: 'ana@example.com', name: 'Ana', role: 'support' })
      if (pathname === '/api/companies')
        return Response.json({ items: [northwind], total: 1, counts: {} })
      if (pathname === '/api/companies/NW1')
        return Response.json({ ...northwind, language: null, people: [] })
      if (pathname === '/api/companies/c1/history')
        return Response.json({ items: limits.sent.map(historyEntry).reverse() })

      return limits.answer(request) ?? Response.json({ status: 404 }, { status: 404 })
    },
  })

  return { record: await screen.findByRole('dialog', { name: /Northwind/ }), ...limits }
}

describe('Empresas › Límites', () => {
  it('@id:companies-851-1 Support raises it from the record, with a reason, and it is an exception', async () => {
    const { record, sent } = await openRecord({ general: 3, used: 1 })
    expect(await within(record).findByText('1 de 3')).toBeTruthy()
    expect(within(record).getByText('General')).toBeTruthy()

    await userEvent.click(
      within(record).getByRole('button', { name: 'Cambiar… Personas por empresa' }),
    )
    const dialog = await screen.findByRole('alertdialog', { name: /de Northwind/ })
    const save = within(dialog).getByRole('button', { name: 'Guardar' }) as HTMLButtonElement
    expect(within(dialog).getByText('El general es 3.')).toBeTruthy()
    const figure = within(dialog).getByRole('textbox', { name: 'Personas por empresa' })
    await userEvent.clear(figure)
    await userEvent.type(figure, '10')
    expect(save.disabled).toBe(true)
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Motivo' }), 'Abren sede')
    await userEvent.click(save)

    expect(await screen.findByText('Northwind: 10')).toBeTruthy()
    expect(await within(record).findByText('1 de 10')).toBeTruthy()
    expect(within(record).getByText('Excepción')).toBeTruthy()
    expect(sent).toEqual([
      {
        path: '/api/settings',
        body: {
          key: 'core.max-people',
          companyId: 'c1',
          personId: null,
          value: 10,
          reason: 'Abren sede',
        },
        key: expect.any(String),
      },
    ])
  })

  it.each([
    { used: 8, notice: 'cerca del límite', badge: 'Cerca del límite' },
    { used: 10, notice: 'lleno', badge: 'Lleno' },
  ])('@id:companies-851-2 with $used of 10 the tab says so before opening it', async (one) => {
    const { record } = await openRecord({ general: 3, used: one.used, exception: 10 }, '')

    const tab = await within(record).findByRole('tab', { name: new RegExp(`${one.notice}$`) })
    await userEvent.click(tab)

    expect(within(record).getByText(`${one.used} de 10`)).toBeTruthy()
    expect(within(record).getByText(one.badge)).toBeTruthy()
  })

  it('with room left the tab says nothing', async () => {
    const { record } = await openRecord({ general: 10, used: 7 })

    await within(record).findByText('7 de 10')

    expect(within(record).getByRole('tab', { name: 'Límites' })).toBeTruthy()
  })

  it('a link opens Configuración with only the exceptions of the company', async () => {
    const { record } = await openRecord({ general: 3, used: 1 })

    const link = await within(record).findByRole('link', { name: 'Ver en Configuración' })

    expect(link.getAttribute('href')).toBe('/settings?f.company=c1')
  })

  it('an exception is changed and removed there too, the focus stays in its limit and the history tells both', async () => {
    const { record, sent } = await openRecord({ general: 3, used: 1, exception: 10 })
    const change = await within(record).findByRole('button', { name: /^Cambiar…/ })
    await userEvent.click(change)
    const figure = await screen.findByRole('textbox', { name: 'Personas por empresa' })
    await userEvent.clear(figure)
    await userEvent.type(figure, '20')
    await userEvent.type(screen.getByRole('textbox', { name: 'Motivo' }), 'Más gente')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await within(record).findByText('1 de 20')

    await userEvent.click(within(record).getByRole('button', { name: /^Quitar la excepción…/ }))
    await userEvent.type(await screen.findByRole('textbox', { name: 'Motivo' }), 'Ya no')
    await userEvent.click(screen.getByRole('button', { name: 'Quitar' }))

    expect(await screen.findByText('Northwind vuelve al límite general')).toBeTruthy()
    expect(await within(record).findByText('1 de 3')).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(change))
    expect(sent.map(({ path }) => path)).toEqual(['/api/settings/x1', '/api/settings/x1/remove'])

    await userEvent.click(within(record).getByRole('tab', { name: 'Historial' }))
    const [removed, changed] = await within(record).findAllByRole('listitem')
    expect(removed?.textContent).toContain('Quitó la excepción: 20.')
    expect(removed?.textContent).toContain('Motivo: Ya no')
    expect(changed?.textContent).toContain('Pasó de 10 a 20.')
  })

  it('refused, the dialog stays with what was written', async () => {
    const refuse = { status: 409, code: 'companies.stale_version' }
    const { record } = await openRecord({ general: 3, used: 1, refuse })
    await userEvent.click(await within(record).findByRole('button', { name: /^Cambiar…/ }))
    const dialog = await screen.findByRole('alertdialog')
    const reason = within(dialog).getByRole('textbox', { name: 'Motivo' }) as HTMLTextAreaElement
    await userEvent.click(within(dialog).getByRole('radio', { name: 'Sin límite' }))
    await userEvent.type(reason, 'Otra sede')
    const save = within(dialog).getByRole('button', { name: 'Guardar' }) as HTMLButtonElement
    await userEvent.click(save)

    await waitFor(() => expect(save.getAttribute('aria-busy')).toBeNull())
    expect(reason.isConnected && reason.value).toBe('Otra sede')
  })
})
