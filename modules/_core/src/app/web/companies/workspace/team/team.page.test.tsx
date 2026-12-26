// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
import { cleanup, configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { initI18n } from '../../../_shared/i18n/i18n'
import { problem, renderApp } from '../../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../../_shared/testing/_shared/warm-app'
import { ALMACEN, ANA, forbidden, INVITED, LUCIA, PAU, teamApi } from './team.page.test-support'

// Ticket #410: Empresa › Equipo, the list of the people of the company.

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(() => {
  cleanup()
  // Whether the figures are open is remembered.
  localStorage.clear()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

type Options = NonNullable<Parameters<typeof teamApi>[0]>

async function openTeam(options: Options = {}, search = '') {
  const asked: URLSearchParams[] = []
  const rendered = renderApp({
    path: `/c/northwind/team${search}`,
    answer: teamApi({ asked, ...options }),
  })
  await screen.findByRole('heading', { level: 1, name: 'Equipo' })

  return { ...rendered, asked }
}

const rowOf = (name: string) => {
  const row = screen
    .getAllByRole('row')
    .find((candidate) => within(candidate).queryByRole('link', { name }))
  if (!row) throw new Error(`no row of ${name}`)

  return within(row)
}

describe('Empresa › Equipo', () => {
  it('@id:companies-410-3 each row says the strongest access in two lines, with how many more there are', async () => {
    await openTeam({ items: [LUCIA, PAU, ANA] })

    expect(rowOf('Ana').getByText('Sede Norte')).toBeTruthy()
    expect(rowOf('Ana').getByText('+1')).toBeTruthy()
    expect(rowOf('Ana').getByText('Administrador')).toBeTruthy()
    expect(rowOf('Lucía').getByText('Toda la empresa')).toBeTruthy()
    expect(rowOf('Lucía').getByText('Propietario')).toBeTruthy()
    expect(rowOf('Pau').getByText('Sin acceso')).toBeTruthy()
  })

  it('the figures are views: they count everybody and choosing one asks for its roles', async () => {
    const { asked, router } = await openTeam()
    const summary = await screen.findByRole('button', {
      name: /Miembros 6 · Propietarios y administradores 3/,
    })
    await userEvent.click(summary)

    await userEvent.click(screen.getByRole('radio', { name: /Propietarios y administradores/ }))

    await waitFor(() => expect(asked.at(-1)?.get('f.role')).toBe('owner,admin'))
    expect(router.state.location.search).toMatchObject({ view: 'managers' })
  })

  it('@id:companies-410-12 what is typed is asked for once it settles, and is marked in the names', async () => {
    const { asked } = await openTeam()
    const before = asked.length

    await userEvent.type(screen.getByRole('searchbox', { name: 'Buscar miembros' }), 'ana')

    await waitFor(() => expect(asked.at(-1)?.get('q')).toBe('ana'))
    expect(asked.length).toBe(before + 1)
    expect(rowOf('Ana').getAllByText('Ana', { selector: 'mark' })).toHaveLength(1)
  })

  it('@id:companies-410-9 the unit of the address is a filter with its name, which can be removed', async () => {
    const { asked, router } = await openTeam({}, '?f.unit=almacen')
    expect(asked[0]?.get('f.unit')).toBe('almacen')
    expect(await screen.findByRole('button', { name: /^Filtros: .*Almacén Norte/ })).toBeTruthy()

    await userEvent.click(screen.getAllByRole('button', { name: 'Quitar filtros' })[0] as Element)

    await waitFor(() => expect(router.state.location.search).not.toHaveProperty('f.unit'))
    await waitFor(() => expect(asked.at(-1)?.has('f.unit')).toBe(false))
  })

  it('@id:companies-410-6 who administers only one unit gets no text about it under the title', async () => {
    await openTeam({ role: null, manages: ['norte', 'almacen'] })
    await screen.findByRole('button', { name: /Miembros 6/ })

    expect(screen.queryByText(/^Ves a las personas/)).toBeNull()
  })

  it('an access in a unit says the units above it too', async () => {
    await openTeam({ items: [{ ...ANA, access: { roleKey: 'member', unit: ALMACEN } }] })

    expect(await screen.findByText('Sede Norte › Almacén Norte')).toBeTruthy()
  })

  it('@id:companies-410-2 who may not see the people gets the 403 inside the app', async () => {
    renderApp({ path: '/c/northwind/team', answer: teamApi({ list: forbidden }) })

    expect(await screen.findByText('Error 403')).toBeTruthy()
    expect(screen.queryByRole('table')).toBeNull()
  })

  it('a failure is of this view alone and can be tried again', async () => {
    let fails = true
    await openTeam({
      list: () =>
        fails
          ? problem({ status: 400, code: 'api.x' })
          : Response.json({ items: [LUCIA], total: 1, counts: { role: { owner: 1 } } }),
    })
    expect(await screen.findByText('No se ha podido cargar la lista de miembros.')).toBeTruthy()
    fails = false

    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }))

    expect(await screen.findByRole('link', { name: 'Lucía' })).toBeTruthy()
  })

  it('the menu of a row copies the email and does not open the person', async () => {
    const { router } = await openTeam()
    const writeText = vi.fn(async () => {})
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })

    await userEvent.click(screen.getByRole('button', { name: 'Acciones de Ana' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Copiar email' }))

    expect(writeText).toHaveBeenCalledWith('ana@example.com')
    expect(router.state.location.search).not.toHaveProperty('member')
  })

  it('@id:companies-411-23 an invitation comes among the people, by its email, and opens no record of a person', async () => {
    const { router } = await openTeam({ items: [ANA, INVITED] })

    await userEvent.click(screen.getByText('eva@example.com'))

    expect(screen.queryByRole('link', { name: 'eva@example.com' })).toBeNull()
    expect(router.state.location.search).not.toHaveProperty('member')
    await userEvent.click(screen.getByRole('link', { name: 'Ana' }))
    expect(router.state.location.search).toHaveProperty('member')
  })

  it('«Sin acceso» is a role to filter by only when somebody has none', async () => {
    await openTeam({ counts: { role: { owner: 1, none: 1 } } })
    await screen.findByRole('button', { name: /Miembros 2/ })
    await userEvent.click(screen.getByRole('button', { name: /^Filtros/ }))

    expect(await screen.findByRole('checkbox', { name: /Sin acceso/ })).toBeTruthy()
  })
})
