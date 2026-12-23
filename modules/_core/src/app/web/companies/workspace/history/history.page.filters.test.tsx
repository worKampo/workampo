// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
import { cleanup, configure, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { initI18n } from '../../../_shared/i18n/i18n'
import { renderApp } from '../../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../../_shared/testing/_shared/warm-app'
import { structureApi } from '../structure/structure.page.test-support'
import { entries, historyApi, page } from './history.page.test-support'

// Ticket #597: the filters of Empresa › Historial and its address.

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const PEOPLE = [
  { userId: 'u-bea', name: 'Bea', state: 'member', isActor: false, isTarget: true },
  { userId: 'u-luis', name: 'Luis', state: 'member', isActor: true, isTarget: false },
]
const DAY = 24 * 60 * 60_000

function open(search = '', items = entries(2)) {
  const asked: URLSearchParams[] = []
  const history = historyApi(() => page(items), asked)
  const structure = structureApi()
  const { router } = renderApp({
    path: `/c/northwind/history${search}`,
    answer: (request: Request) => {
      const { pathname } = new URL(request.url)
      if (pathname === '/api/t/northwind/history-participants')
        return Response.json({ items: PEOPLE })
      if (pathname === '/api/t/northwind/units') return structure(request)

      return history(request)
    },
  })
  const sent = () => Object.fromEntries(asked.at(-1) ?? [])
  const address = () => Object.fromEntries(new URLSearchParams(router.state.location.searchStr))

  return { asked, router, sent, address }
}

const trigger = (name: RegExp | string = /^Filtros/) => screen.findByRole('button', { name })
async function panel() {
  await userEvent.click(await trigger())

  return screen.findByRole('dialog', { name: 'Filtros' })
}
const button = (area: HTMLElement, name: RegExp | string) =>
  within(area).findByRole('button', { name })
const apply = async (area: HTMLElement) => userEvent.click(await button(area, /^Mostrar/))
async function choose(area: HTMLElement, { group, option }: { group: RegExp; option: RegExp }) {
  await userEvent.click(await button(area, group))
  await userEvent.click(await within(area).findByRole('checkbox', { name: option }))
}
const clear = async () =>
  userEvent.click((await screen.findAllByRole('button', { name: 'Quitar filtros' }))[0] as Element)

describe('the filters of the panel', () => {
  it('@id:companies-597-1 has the six filters in two levels, with 30 days and nothing chosen', async () => {
    open()
    const filters = await panel()

    for (const name of [
      'Periodo: Últimos 30 días',
      'Área: Todas',
      'Acción: Todas',
      'Quién lo hizo: Todos',
      'Sobre: Todos',
      'Dónde: Toda la empresa',
    ])
      expect(await button(filters, name)).toBeTruthy()
  })

  it('@id:companies-597-1 several filters and values go to the address and to the API', async () => {
    const { sent, address } = open()
    const filters = await panel()
    await choose(filters, { group: /^Área:/, option: /^Estructura/ })
    await userEvent.click(within(filters).getByRole('checkbox', { name: /^Equipo/ }))
    await userEvent.click(within(filters).getByRole('button', { name: 'Filtros' }))
    await choose(filters, { group: /^Dónde:/, option: /^Sede Norte/ })
    await apply(filters)

    const chosen = { 'f.area': 'core.units,core.members', 'f.unitId': 'norte' }
    await waitFor(() => expect(sent()).toMatchObject(chosen))
    expect(address()).toMatchObject(chosen)
    expect(sent()['f.from']).toBeUndefined()
  })

  it('@id:companies-597-1 offers who did it, with support first, and about whom', async () => {
    const { sent } = open()
    const filters = await panel()
    await userEvent.click(await button(filters, /^Quién lo hizo:/))
    await within(filters).findByRole('checkbox', { name: /Luis/ })
    const offered = within(filters).getAllByRole('checkbox')
    expect(offered[0]?.closest('label')?.textContent).toContain('Soporte de worKampo')
    expect(within(filters).queryByRole('checkbox', { name: /Bea/ })).toBeNull()
    await userEvent.click(within(filters).getByRole('checkbox', { name: /Luis/ }))
    await userEvent.click(within(filters).getByRole('button', { name: 'Filtros' }))
    await choose(filters, { group: /^Sobre:/, option: /Bea/ })
    expect(within(filters).getByRole('checkbox', { name: /La empresa/ })).toBeTruthy()
    expect(within(filters).queryByRole('checkbox', { name: /Luis/ })).toBeNull()
    await apply(filters)

    await waitFor(() =>
      expect(sent()).toMatchObject({ 'f.actorId': 'u-luis', 'f.targetId': 'u-bea' }),
    )
  })

  it('@id:companies-597-1 «Personalizado» takes two days, and both go to the address', async () => {
    const { address } = open()
    const filters = await panel()
    await userEvent.click(await button(filters, /^Periodo:/))
    await userEvent.click(within(filters).getByRole('radio', { name: /Personalizado/ }))
    fireEvent.change(await within(filters).findByLabelText('Desde'), {
      target: { value: '2026-12-01' },
    })
    fireEvent.change(within(filters).getByLabelText('Hasta'), { target: { value: '2026-12-05' } })
    await apply(filters)

    await waitFor(() => expect(address()['f.period']).toBe('2026-12-01..2026-12-05'))
  })
})

describe('the filters from the address', () => {
  it('@id:companies-597-2 a value every object has as a name («toString») is one more unknown value, with its name', async () => {
    open('?f.area=toString&f.action=constructor')

    const filters = await panel()
    expect(await button(filters, 'Área: Otra')).toBeTruthy()
    expect(await button(filters, 'Acción: Hizo otro cambio')).toBeTruthy()
  })

  it('@id:companies-597-2 «f.area=support» arrives applied and can be removed', async () => {
    const { sent, address } = open('?f.area=support')

    expect(await trigger('Filtros: Soporte')).toBeTruthy()
    expect(sent()['f.area']).toBe('support')
    await clear()

    await waitFor(() => expect(sent()['f.area']).toBeUndefined())
    expect(address()['f.area']).toBeUndefined()
  })

  it('@id:companies-597-2 «about» arrives as «f.targetId», and the first change writes «f.*» only', async () => {
    const { sent, address } = open('?about=u-bea')
    await screen.findByRole('table')
    await waitFor(() => expect(sent()['f.targetId']).toBe('u-bea'))
    const filters = await panel()
    await choose(filters, { group: /^Área:/, option: /^Equipo/ })
    await apply(filters)

    const both = { 'f.targetId': 'u-bea', 'f.area': 'core.members' }
    await waitFor(() => expect(address()).toEqual(both))
    expect(sent()).toMatchObject(both)
    await clear()
    await waitFor(() => expect(sent()['f.targetId']).toBeUndefined())
    expect(address()).toEqual({})
  })

  it('@id:companies-597-2 «unit» arrives as «f.unitId» and can be removed', async () => {
    const { sent, address } = open('?unit=norte')
    await screen.findByRole('table')
    await waitFor(() => expect(sent()['f.unitId']).toBe('norte'))
    expect(await trigger('Filtros: Sede Norte')).toBeTruthy()
    await clear()

    await waitFor(() => expect(sent()['f.unitId']).toBeUndefined())
    expect(address()).toEqual({})
  })

  it('@id:companies-597-2 a value the page does not offer is kept and can be unchecked', async () => {
    const { sent, address } = open('?f.actorId=u-gone')
    await screen.findByRole('table')
    await waitFor(() => expect(sent()['f.actorId']).toBe('u-gone'))
    const filters = await panel()
    await choose(filters, { group: /^Área:/, option: /^Equipo/ })
    await apply(filters)
    await waitFor(() => expect(sent()['f.area']).toBe('core.members'))
    expect(sent()['f.actorId']).toBe('u-gone')

    const again = await panel()
    await userEvent.click(await button(again, /^Quién lo hizo:/))
    const chosen = within(again).getAllByRole('checkbox', { checked: true })
    expect(chosen).toHaveLength(1)
    await userEvent.click(chosen[0] as Element)
    await apply(again)

    await waitFor(() => expect(address()['f.actorId']).toBeUndefined())
    expect(sent()['f.actorId']).toBeUndefined()
  })

  it('@id:companies-597-2 «f.period=7» and «90» ask from that many days ago', async () => {
    for (const days of [7, 90]) {
      const { sent } = open(`?f.period=${days}`)
      await screen.findByRole('table')

      await waitFor(() => expect(sent()['f.from']).toBeDefined())
      const age = (Date.now() - Date.parse(sent()['f.from'] as string)) / DAY
      expect(age).toBeGreaterThan(days - 1)
      expect(age).toBeLessThanOrEqual(days + 1)
      cleanup()
    }
  })

  it('@id:companies-597-2 «f.period=1» asks from the local midnight of today', async () => {
    const { sent } = open('?f.period=1')
    await screen.findByRole('table')

    await waitFor(() => expect(sent()['f.from']).toBeDefined())
    expect(Date.parse(sent()['f.from'] as string)).toBe(new Date().setHours(0, 0, 0, 0))
  })

  it('@id:companies-597-2 a period of two local days asks for both days whole', async () => {
    const { sent } = open('?f.period=2026-12-01..2026-12-05')
    await screen.findByRole('table')

    await waitFor(() => expect(sent()['f.to']).toBeDefined())
    expect(Date.parse(sent()['f.from'] ?? '')).toBe(new Date(2026, 11, 1).getTime())
    const to = Date.parse(sent()['f.to'] as string)
    expect(to).toBeGreaterThanOrEqual(new Date(2026, 11, 5, 23, 59, 59).getTime())
    expect(to).toBeLessThanOrEqual(new Date(2026, 11, 6).getTime())
  })

  it('@id:companies-597-2 a period with only its end asks from the beginning', async () => {
    const { sent } = open('?f.period=..2026-12-05')
    await screen.findByRole('table')

    await waitFor(() => expect(sent()['f.to']).toBeDefined())
    // Without a start the API would read only the 30 days before that end.
    expect(Date.parse(sent()['f.from'] as string)).toBe(0)
    expect(screen.getByText(/No hay más cambios en este periodo/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: /^Ampliar/ })).toBeNull()
  })

  it('@id:companies-597-2 «Hoy» is of the day each list is asked for', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 5, 23, 50) })
    const { sent } = open('?f.period=1')
    await screen.findByRole('table')
    expect(sent()['f.from']).toBe(new Date(2026, 11, 5).toISOString())

    vi.setSystemTime(new Date(2026, 11, 6, 0, 10))
    const filters = await panel()
    await userEvent.click(await button(filters, /^Área/))
    await userEvent.click(within(filters).getByRole('checkbox', { name: 'Soporte' }))
    await userEvent.click(within(filters).getByRole('button', { name: /^Mostrar/ }))

    await waitFor(() => expect(sent()['f.area']).toBe('support'))
    expect(sent()['f.from']).toBe(new Date(2026, 11, 6).toISOString())
  })

  it('@id:companies-597-2 an address with more values than the API takes asks for the first ones', async () => {
    const { sent } = open(`?f.unitId=${Array.from({ length: 101 }, (_, nth) => `u${nth}`)}`)

    expect(await trigger('Filtros (100)')).toBeTruthy()
    expect(sent()['f.unitId']?.split(',')).toHaveLength(100)
  })

  it('@id:companies-597-1 nothing found with a filter says so', async () => {
    open('?f.area=support', [])

    expect(await screen.findByText('Ningún cambio coincide')).toBeTruthy()
    expect(screen.getByText('Prueba con otro periodo u otros filtros.')).toBeTruthy()
  })
})

describe('widening the period', () => {
  it('@id:companies-597-2 goes today, 7, 30 and 90 days through the address, keeping the filters', async () => {
    const { sent, address } = open('?f.period=1&f.area=support', entries(1))
    const widen = async (days: number) =>
      userEvent.click(await screen.findByRole('button', { name: `Ampliar a ${days} días` }))

    expect(await screen.findByText(/No hay más cambios hoy/)).toBeTruthy()
    await widen(7)
    await waitFor(() => expect(address()['f.period']).toBe('7'))
    expect(await screen.findByText(/No hay más cambios en los últimos 7 días/)).toBeTruthy()

    await widen(30)
    await waitFor(() => expect(address()['f.period']).toBeUndefined())
    await waitFor(() => expect(sent()['f.from']).toBeUndefined())

    await widen(90)
    await waitFor(() => expect(address()['f.period']).toBe('90'))
    expect(await screen.findByText(/No hay más cambios en los últimos 90 días/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: /^Ampliar/ })).toBeNull()
    expect(address()['f.area']).toBe('support')
    expect(sent()['f.area']).toBe('support')
  })
})
