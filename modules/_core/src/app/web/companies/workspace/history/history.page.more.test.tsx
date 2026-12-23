// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
import { cleanup, configure, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { initI18n } from '../../../_shared/i18n/i18n'
import { renderApp } from '../../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../../_shared/testing/_shared/warm-app'
import { entries, forbidden, historyApi, notMember, page } from './history.page.test-support'

// Ticket #462: going on with «Cargar más», reaching further back, and what is shown when a load fails.

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const open = (answer: ReturnType<typeof historyApi>, search = '') =>
  renderApp({ path: `/c/northwind/history${search}`, answer })
const table = () => screen.findByRole('table')
const rows = async () =>
  within(await table())
    .getAllByRole('row')
    .slice(1)
const more = () => screen.findByRole('button', { name: 'Cargar más' })
// The menu also has it under «Recientes».
const menuEntry = (name: string) => screen.getAllByRole('link', { name })[0] as HTMLElement
const LOAD_MORE_ERROR = /No se han podido cargar más cambios/
const failed = () => Response.json({ error: { code: 'api.unknown' } }, { status: 400 })

describe('«Cargar más»', () => {
  it('@id:companies-462-1 the 50 newest, then the rest under them, never a total', async () => {
    const asked: URLSearchParams[] = []
    open(
      historyApi(
        (query) => (query.get('cursor') ? page(entries(10, 50)) : page(entries(50), 'c50')),
        asked,
      ),
    )
    expect(await rows()).toHaveLength(50)
    expect(screen.getByText('50 cambios · últimos 30 días')).toBeTruthy()

    await userEvent.click(await more())

    await waitFor(async () => expect(await rows()).toHaveLength(60))
    expect(asked.map((query) => query.get('cursor'))).toEqual([null, 'c50'])
    expect(screen.getByText(/No hay más cambios en los últimos 30 días/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Cargar más' })).toBeNull()
  })

  it('another order, and going back to the first one, start again from the top', async () => {
    const asked: URLSearchParams[] = []
    open(
      historyApi(
        (query) => (query.get('cursor') ? page(entries(10, 50)) : page(entries(50), 'c50')),
        asked,
      ),
    )
    await userEvent.click(await more())
    await waitFor(async () => expect(await rows()).toHaveLength(60))
    const sort = async () =>
      userEvent.click(within(await table()).getByRole('button', { name: /Cuándo/ }))

    await sort()
    await waitFor(async () => expect(await rows()).toHaveLength(50))
    await sort()
    await waitFor(() => expect(asked).toHaveLength(4))

    expect(asked.map((query) => [query.get('sort'), query.get('cursor')])).toEqual([
      ['-createdAt', null],
      ['-createdAt', 'c50'],
      ['createdAt', null],
      ['-createdAt', null],
    ])
    expect(await rows()).toHaveLength(50)
  })

  it('a load that fails keeps the rows, says so and can be asked again', async () => {
    let fails = true
    open(
      historyApi((query) => {
        if (!query.get('cursor')) return page(entries(50), 'c50')
        return fails ? failed() : page(entries(1, 50))
      }),
    )
    await userEvent.click(await more())

    expect(await screen.findByText(LOAD_MORE_ERROR)).toBeTruthy()
    expect(await rows()).toHaveLength(50)
    fails = false
    await userEvent.click(await more())
    await waitFor(async () => expect(await rows()).toHaveLength(51))
  })

  it('losing the access meanwhile leads to the «no access» page', async () => {
    open(historyApi((query) => (query.get('cursor') ? forbidden() : page(entries(50), 'c50'))))

    await userEvent.click(await more())

    expect(await screen.findByText('No tienes acceso a esto')).toBeTruthy()
    expect(screen.queryByText(LOAD_MORE_ERROR)).toBeNull()
  })

  it('leaving the company meanwhile takes the rows away too', async () => {
    open(historyApi((query) => (query.get('cursor') ? notMember() : page(entries(50), 'c50'))))

    await userEvent.click(await more())

    expect(await screen.findByText('Página no encontrada')).toBeTruthy()
    expect(screen.queryByText(LOAD_MORE_ERROR)).toBeNull()
    expect(screen.queryByRole('table')).toBeNull()
  })

  it('the entry of the menu, from another order, starts from the top as well', async () => {
    const asked: URLSearchParams[] = []
    open(
      historyApi(
        (query) => (query.get('cursor') ? page(entries(10, 50)) : page(entries(50), 'c50')),
        asked,
      ),
    )
    await userEvent.click(await more())
    await waitFor(async () => expect(await rows()).toHaveLength(60))
    await userEvent.click(within(await table()).getByRole('button', { name: /Cuándo/ }))
    await waitFor(async () => expect(await rows()).toHaveLength(50))

    // A press with no hover before, which would load it.
    fireEvent.click(menuEntry('Historial'))

    await waitFor(() => expect(asked.at(-1)?.get('sort')).toBe('-createdAt'))
    expect(asked).toHaveLength(4)
    expect(asked.at(-1)?.get('cursor')).toBeNull()
    await waitFor(async () => expect(await rows()).toHaveLength(50))
  })
})

describe('coming back to the page', () => {
  it('shows nothing from before until the API answers, which may no longer allow it', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    let allowed = true
    open(historyApi(() => (allowed ? page(entries(2)) : forbidden())))
    expect(await rows()).toHaveLength(2)

    allowed = false
    vi.setSystemTime(Date.now() + 60_000)
    fireEvent.click(menuEntry('Inicio'))
    await waitFor(() => expect(screen.queryByRole('table')).toBeNull())
    const seen = vi.fn()
    const watch = new MutationObserver(() => {
      if (screen.queryAllByText('Unidad 0').length > 0) seen()
    })
    watch.observe(document.body, { childList: true, subtree: true })
    fireEvent.click(menuEntry('Historial'))

    expect(await screen.findByText('No tienes acceso a esto')).toBeTruthy()
    watch.disconnect()
    expect(seen).not.toHaveBeenCalled()
  })
})

describe('the period', () => {
  it('reaches 90 days from the end of the list, once', async () => {
    const asked: URLSearchParams[] = []
    open(historyApi((query) => page(entries(query.get('f.from') ? 3 : 2)), asked))

    await userEvent.click(await screen.findByRole('button', { name: 'Ampliar a 90 días' }))

    await waitFor(async () => expect(await rows()).toHaveLength(3))
    const from = Date.parse(asked.at(-1)?.get('f.from') ?? '')
    expect(Math.round((Date.now() - from) / 86_400_000)).toBe(90)
    expect(screen.getByText(/No hay más cambios en los últimos 90 días/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Ampliar a 90 días' })).toBeNull()
  })

  it('another order in the wide period asks for that period only', async () => {
    const asked: URLSearchParams[] = []
    open(historyApi(() => page(entries(2)), asked))
    await userEvent.click(await screen.findByRole('button', { name: 'Ampliar a 90 días' }))
    await screen.findByText(/No hay más cambios en los últimos 90 días/)

    await userEvent.click(within(await table()).getByRole('button', { name: /Cuándo/ }))

    await waitFor(() => expect(asked.at(-1)?.get('sort')).toBe('createdAt'))
    expect(asked.map((query) => query.has('f.from'))).toEqual([false, true, true])
  })

  it('an empty one says so and reaches further, without losing the focus', async () => {
    open(historyApi((query) => page(query.get('f.from') ? entries(1) : [])))
    expect(await screen.findByText('No hay cambios en los últimos 30 días')).toBeTruthy()

    await userEvent.click(screen.getByRole('button', { name: 'Ampliar a 90 días' }))

    expect(await rows()).toHaveLength(1)
    expect(document.activeElement).not.toBe(document.body)
  })

  it('with nothing in 90 days either, says there may be earlier ones', async () => {
    open(historyApi(() => page([])))

    await userEvent.click(await screen.findByRole('button', { name: 'Ampliar a 90 días' }))

    expect(await screen.findByText('No hay cambios en los últimos 90 días')).toBeTruthy()
    expect(screen.getByText(/Puede haber cambios anteriores/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Ampliar a 90 días' })).toBeNull()
  })
})

describe('when the history cannot be loaded', () => {
  it('says the changes are still saved and tries again', async () => {
    let fails = true
    open(historyApi(() => (fails ? failed() : page(entries(1)))))
    expect(await screen.findByText('No se ha podido cargar el historial.')).toBeTruthy()

    fails = false
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }))

    expect(await rows()).toHaveLength(1)
  })
})
