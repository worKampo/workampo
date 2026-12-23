// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
import { cleanup, configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { initI18n } from '../../../_shared/i18n/i18n'
import { renderApp } from '../../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../../_shared/testing/_shared/warm-app'
import {
  DELETED,
  entries,
  entry,
  forbidden,
  historyApi,
  notMember,
  page,
  SUPPORT,
  stubPhone,
} from './history.page.test-support'

// Ticket #462: the table of Empresa › Historial, what each cell says and who may open it.

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const open = (answer: ReturnType<typeof historyApi>, search = '') =>
  renderApp({ path: `/c/northwind/history${search}`, answer })
const table = () => screen.findByRole('table')
const rows = async () =>
  within(await table())
    .getAllByRole('row')
    .slice(1)

describe('the table of the history', () => {
  it('has its columns, «Área» hidden, and asks for the 50 newest', async () => {
    const asked: URLSearchParams[] = []
    open(historyApi(() => page(entries(2)), asked))

    const headers = within(await table()).getAllByRole('columnheader')
    expect(headers.map((header) => header.textContent?.trim())).toEqual([
      'Cuándo',
      'Quién',
      'Acción',
      'Sobre',
      'Dónde',
    ])
    expect(Object.fromEntries(asked[0] ?? [])).toEqual({ pageSize: '50', sort: '-createdAt' })
    expect(document.title).toContain('Historial')
  })

  it('says who, what, about what and where, with the other units behind «+N»', async () => {
    const units = ['Sede Norte', 'Sede Sur', 'Finanzas'].map((name) => ({
      id: name,
      name,
      isRoot: false,
    }))
    open(historyApi(() => page([entry(1, { units })])))

    const [row] = await rows()
    for (const text of ['Luis', 'Renombró la unidad', 'Unidad 1', 'Sede Norte', '+2'])
      expect(within(row as HTMLElement).getByText(text)).toBeTruthy()
    await userEvent.hover(within(row as HTMLElement).getByText('+2'))
    expect((await screen.findByRole('tooltip')).textContent).toBe('Sede Norte, Sede Sur, Finanzas')
  })

  it('says «Toda la empresa» for a change on the root, not the name of the company', async () => {
    const units = [{ id: 'c1', name: 'Northwind Logistics', isRoot: true }]
    open(historyApi(() => page([entry(1, { units })])))

    const [row] = await rows()
    expect(within(row as HTMLElement).getByText('Toda la empresa')).toBeTruthy()
    expect(within(row as HTMLElement).queryByText('Northwind Logistics')).toBeNull()
  })

  it('shows support as support, and a deleted account as such', async () => {
    open(historyApi(() => page([SUPPORT, DELETED])))

    const [support, deleted] = await rows()
    for (const text of ['Soporte de worKampo', 'Hizo otro cambio', 'La empresa', 'Toda la empresa'])
      expect(within(support as HTMLElement).getByText(text)).toBeTruthy()
    expect(within(deleted as HTMLElement).getByText('Cuenta eliminada')).toBeTruthy()
  })

  it('keeps the exact date behind the short one', async () => {
    open(historyApi(() => page([entry(0)])))

    const [row] = await rows()
    const time = (row as HTMLElement).querySelector('time') as HTMLElement
    expect(time.getAttribute('datetime')).toBe('2026-11-28T09:30:00.000Z')
    await userEvent.hover(time)
    expect((await screen.findByRole('tooltip')).textContent).toMatch(/2026/)
  })

  it('sorts by date only, both ways, and keeps it in the address', async () => {
    const asked: URLSearchParams[] = []
    const { router } = open(historyApi(() => page(entries(2)), asked))
    const headers = within(await table()).getAllByRole('columnheader')
    expect(headers.filter((header) => header.hasAttribute('aria-sort'))).toHaveLength(1)

    await userEvent.click(within(await table()).getByRole('button', { name: /Cuándo/ }))

    await waitFor(() => expect(asked.at(-1)?.get('sort')).toBe('createdAt'))
    expect(router.state.location.search).toEqual({ sort: 'createdAt' })
  })
})

describe('what has no name, and the hidden column', () => {
  it('says so for a person and a unit that never had one', async () => {
    const nameless = { id: 'x', name: null }
    const actor = { type: 'person', userId: 'u', name: null, state: 'left' }
    const units = [{ ...nameless, isRoot: false }]
    open(
      historyApi(() => page([entry(1, { actor, target: { type: 'unit', ...nameless }, units })])),
    )

    const [row] = await rows()
    expect(within(row as HTMLElement).getByText('Sin nombre')).toBeTruthy()
    expect(within(row as HTMLElement).getAllByText('Unidad sin nombre')).toHaveLength(2)
  })

  it('«Área», once shown, names the area of each change', async () => {
    const unknown = entry(3, { area: 'farm.herds' })
    open(
      historyApi(() => page([entry(1), SUPPORT, unknown])),
      '?cols=createdAt,who,area',
    )

    const areas = (await rows()).map((row) => row.lastElementChild?.textContent)
    expect(areas).toEqual(['Estructura', 'Soporte', 'Otra'])
  })
})

describe('on a phone', () => {
  it('each change is a card that reads as a sentence, support with its badge', async () => {
    stubPhone()
    const errors = vi.spyOn(console, 'error')
    open(historyApi(() => page([entry(0), SUPPORT])))

    const items = await screen.findAllByRole('listitem')
    const [change, support] = items.filter((item) => item.querySelector('time'))
    expect(change?.textContent).toContain('Luis renombró la unidad · Unidad 0')
    expect(support?.textContent).toContain('Soporte de worKampo hizo otro cambio · La empresa')
    expect(screen.queryByRole('table')).toBeNull()
    // A block inside a paragraph is what React complains of here.
    expect(errors.mock.calls.flat().join(' ')).not.toContain('cannot be a descendant')
  })
})

describe('who opens the history', () => {
  it('@id:companies-462-3 the 403 of the API is the «no access» page, with the menu', async () => {
    open(historyApi(forbidden))

    expect(await screen.findByText('No tienes acceso a esto')).toBeTruthy()
    expect(screen.queryByRole('table')).toBeNull()
    expect(screen.getByRole('link', { name: 'Inicio' })).toBeTruthy()
  })

  it.each([
    { status: 403, refuses: forbidden, text: 'No tienes acceso a esto' },
    { status: 404, refuses: notMember, text: 'Página no encontrada' },
  ])('so is the $status of the people the filters offer', async ({ refuses, text }) => {
    const list = historyApi(() => page(entries(2)))
    open((request) =>
      new URL(request.url).pathname.endsWith('/history-participants') ? refuses() : list(request),
    )

    expect(await screen.findByText(text)).toBeTruthy()
    expect(screen.queryByRole('table')).toBeNull()
  })
})
