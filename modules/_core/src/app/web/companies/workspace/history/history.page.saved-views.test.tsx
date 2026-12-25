// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
import { cleanup, configure, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../../_shared/i18n/i18n'
import { renderApp } from '../../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../../_shared/testing/_shared/warm-app'
import { viewState, withViewsApi } from '../_shared/saved-views/saved-views.test-support'
import { entries, historyApi, page } from './history.page.test-support'

// Ticket #356: the views each person saves in Empresa › Historial, whose list the API filters.

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(cleanup)

const UNITS_OLDEST = {
  id: 'mine',
  name: 'Cambios de estructura',
  state: viewState({ sort: 'createdAt', pageSize: 25, f: { area: ['core.units'] } }),
}

function open({
  search = '',
  ...views
}: { search?: string } & NonNullable<Parameters<typeof withViewsApi>[1]> = {}) {
  const asked: URLSearchParams[] = []
  const api = withViewsApi(
    historyApi(() => page(entries(2)), asked),
    views,
  )
  const { router, queryClient } = renderApp({
    path: `/c/northwind/history${search}`,
    answer: api.answer,
  })
  const address = () => Object.fromEntries(new URLSearchParams(router.state.location.searchStr))

  return { ...api, router, queryClient, lists: asked, address }
}

const opened = () => screen.findByRole('button', { name: /Cambios de estructura/ })

describe('the saved views of Historial', () => {
  it('@id:companies-356-6 opens in the view used last, asking the API for its list and no other', async () => {
    const { lists, address } = open({ items: [UNITS_OLDEST], last: 'mine' })

    await opened()
    await waitFor(() => expect(address()).toEqual({ view: 'mine' }))
    expect(lists.length).toBeGreaterThan(0)
    for (const query of lists)
      expect(Object.fromEntries(query)).toMatchObject({ 'f.area': 'core.units', pageSize: '25' })
    expect(new Set(lists.map(String)).size).toBe(1)
  })

  it('@id:companies-356-1 a link to a saved view asks for its filters, order and page size', async () => {
    const { lists } = open({ search: '?view=mine', items: [UNITS_OLDEST] })

    await opened()
    expect(Object.fromEntries(lists.at(-1) ?? [])).toMatchObject({
      'f.area': 'core.units',
      sort: 'createdAt',
      pageSize: '25',
    })
  })

  it('@id:companies-356-5 a view of someone else is the whole history, with no error', async () => {
    const { lists } = open({ search: '?view=foreign', items: [UNITS_OLDEST] })

    await screen.findByRole('heading', { level: 1, name: 'Historial' })
    await waitFor(() => expect(lists.length).toBeGreaterThan(0))
    expect(lists.at(-1)?.get('f.area')).toBeNull()
  })

  it('@id:companies-356-6 coming back when the saved views fail opens with the ones it had', async () => {
    let broken = false
    const { lists, router, queryClient } = open({
      items: [UNITS_OLDEST],
      last: 'mine',
      fails: () => (broken ? 'api.unknown' : undefined),
    })
    await opened()
    await router.navigate({ to: '/c/$slug/structure', params: { slug: 'northwind' } })
    await screen.findByRole('heading', { level: 1, name: 'Estructura' })
    broken = true
    await queryClient.invalidateQueries({ refetchType: 'none' })

    await router.navigate({ to: '/c/$slug/history', params: { slug: 'northwind' } })

    await opened()
    expect(new Set(lists.map((query) => query.get('f.area')))).toEqual(new Set(['core.units']))
  })

  it('without the saved views the history opens all the same', async () => {
    const { lists } = open({ fails: () => 'api.unknown' })

    await screen.findByRole('heading', { level: 1, name: 'Historial' })
    await waitFor(() => expect(lists.length).toBeGreaterThan(0))
    await userEvent.click(await screen.findByRole('button', { name: /^Vista/ }))
    expect(screen.queryByRole('menuitem', { name: 'Guardar vista…' })).toBeNull()
  })
})
