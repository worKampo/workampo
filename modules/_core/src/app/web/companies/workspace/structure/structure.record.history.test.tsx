// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
import { cleanup, configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../../_shared/i18n/i18n'
import { renderApp } from '../../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../../_shared/testing/_shared/warm-app'
import { entries, entry, forbidden, page } from '../history/history.page.test-support'
import { structureApi } from './structure.page.test-support'

// Ticket #597: the tab «Historial» of a unit's record.

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(cleanup)

function open({ role = 'owner' as string | null, items = entries(2), pane = '' } = {}) {
  const asked: URLSearchParams[] = []
  const api = { refuses: false }
  const structure = structureApi()
  const { router } = renderApp({
    path: `/c/northwind/structure?unit=norte${pane}`,
    answer: (request: Request) => {
      const { pathname, searchParams } = new URL(request.url)
      if (pathname === '/api/t/northwind/')
        return Response.json({ name: 'Northwind Logistics', slug: 'northwind', role })
      if (pathname === '/api/t/northwind/history') {
        asked.push(searchParams)

        return api.refuses ? forbidden() : page(items)
      }

      if (pathname === '/api/t/northwind/history-participants') return Response.json({ items: [] })

      return structure(request)
    },
  })

  return { asked, router, api }
}

const drawer = () => screen.findByRole('dialog', { name: 'Sede Norte' })
const tab = async () => within(await drawer()).findByRole('tab', { name: 'Historial' })
const latest = async () => within(await drawer()).findByRole('list', { name: 'Últimos cambios' })

describe('who has the tab', () => {
  for (const role of ['owner', 'admin'])
    it(`@id:companies-597-5 @id:companies-685-7 the ${role} of the company has it, third, after «Ficha»`, async () => {
      open({ role })
      await tab()

      const names = within(await drawer())
        .getAllByRole('tab')
        .map((item) => item.textContent?.trim())
      expect(names).toEqual(['Ficha', 'Accesos', 'Historial'])
    })

  // The context gives no role to whoever only administers below the root.
  for (const [who, role] of [
    ['an admin of only this unit', null],
    ['a member', 'member'],
    ['a viewer', 'viewer'],
  ] as const)
    it(`@id:companies-597-5 ${who} does not have it, nor by its address`, async () => {
      const { asked } = open({ role, pane: '&pane=history' })
      const record = await drawer()
      await within(record).findByRole('textbox', { name: 'Nombre' })

      expect(within(record).queryByRole('tab', { name: 'Historial' })).toBeNull()
      expect(within(record).queryByRole('list', { name: 'Últimos cambios' })).toBeNull()
      expect(asked).toHaveLength(0)
    })
})

describe('what the tab shows', () => {
  it('@id:companies-597-4 the latest changes of the unit, with what, when and who', async () => {
    const renamed = entry(1, { target: { type: 'unit', id: 'almacen', name: 'Almacén Norte' } })
    const { asked, router } = open({ items: [renamed] })

    await userEvent.click(await tab())

    const [change] = within(await latest()).getAllByRole('listitem')
    for (const text of ['Renombró la unidad', 'Almacén Norte', 'Luis'])
      expect(change?.textContent).toContain(text)
    expect(change?.querySelector('time')?.getAttribute('datetime')).toBe(renamed.createdAt)
    expect(
      within(await drawer()).getByText('Los últimos cambios aquí y en lo que tiene dentro.'),
    ).toBeTruthy()
    expect(asked.at(-1)?.get('f.unitId')).toBe('norte')
    expect(asked.at(-1)?.has('f.from')).toBe(false)
    expect(new URLSearchParams(router.state.location.searchStr).get('pane')).toBe('history')
  })

  it('@id:companies-597-4 shows 5 at most, however many there are', async () => {
    open({ items: entries(8), pane: '&pane=history' })

    expect(within(await latest()).getAllByRole('listitem')).toHaveLength(5)
  })

  it('@id:companies-597-4 says there are none in the last 30 days', async () => {
    open({ items: [], pane: '&pane=history' })

    expect(
      await within(await drawer()).findByText('No hay cambios en los últimos 30 días.'),
    ).toBeTruthy()
  })

  it('@id:companies-597-5 leaves nothing of before on screen once the permission is gone', async () => {
    const { api } = open({ pane: '&pane=history' })
    await latest()
    const record = await drawer()

    api.refuses = true
    await userEvent.click(within(record).getByRole('tab', { name: 'Ficha' }))
    await userEvent.click(within(record).getByRole('tab', { name: 'Historial' }))

    await within(record).findByRole('button', { name: 'Reintentar' })
    expect(within(record).queryByRole('list', { name: 'Últimos cambios' })).toBeNull()
  })

  it('@id:companies-597-3 «Ver todo» opens the history filtered by the unit', async () => {
    const { asked } = open({ pane: '&pane=history' })

    const all = await within(await drawer()).findByRole('link', {
      name: 'Ver todo el historial de esta unidad',
    })
    expect(all.textContent).toContain('Ver todo')
    const target = new URL(all.getAttribute('href') ?? '', 'https://app.test')
    expect(target.pathname).toBe('/c/northwind/history')
    expect(target.searchParams.get('unit')).toBe('norte')

    await userEvent.click(all)

    await screen.findByRole('heading', { level: 1, name: 'Historial' })
    await waitFor(() => expect(asked.at(-1)?.get('f.unitId')).toBe('norte'))
  })
})
