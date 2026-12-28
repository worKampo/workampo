// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
import { cleanup, configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../../../../_shared/i18n/i18n'
import { renderApp } from '../../../../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../../../../_shared/testing/_shared/warm-app'
import { NORTHWIND_TREE, structureApi } from '../../structure.page.test-support'

// Ticket #410: from the tab «Accesos» of a unit's record to Empresa › Equipo.

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(cleanup)

const personOf = (name: string, role: string) => ({
  memberId: `m-${name}`,
  userId: `u-${name}`,
  name,
  email: `${name.toLowerCase()}@example.com`,
  role,
})

// The accesses of Almacén Norte: Ana there, Bea through Sede Norte and Leo through the company.
const ACCESSES = {
  here: [personOf('Ana', 'member')],
  above: [
    { person: personOf('Bea', 'admin'), via: { id: 'norte', name: 'Sede Norte' }, isSeen: true },
    {
      person: personOf('Leo', 'owner'),
      via: { id: 'root', name: 'Northwind Logistics' },
      isSeen: false,
    },
  ],
}

async function openAccesses(accesses: unknown = ACCESSES) {
  const structure = structureApi({ items: NORTHWIND_TREE })
  const { router } = renderApp({
    path: '/c/northwind/structure?unit=almacen&pane=access',
    answer: (request: Request) =>
      new URL(request.url).pathname.endsWith('/units/almacen/access')
        ? Response.json(accesses)
        : structure(request),
  })
  const record = within(await screen.findByRole('dialog', { name: 'Almacén Norte' }))
  await record.findByText('Ana')

  return { router, record }
}

describe('the tab «Accesos» of a unit', () => {
  it('@id:companies-410-9 «Gestionar» goes to the people of the unit', async () => {
    const { record } = await openAccesses()

    const link = record.getByRole('link', { name: 'Gestionar los accesos en Equipo' })
    expect(link.textContent).toBe('Gestionar')
    expect(link.getAttribute('href')).toBe('/c/northwind/team?f.unit=almacen')
  })

  it('@id:companies-410-10 a person goes to their record, and their avatar opens their card', async () => {
    const { router, record } = await openAccesses()
    await userEvent.click(record.getByRole('button', { name: 'Resumen de Ana' }))
    expect(await screen.findByRole('dialog', { name: 'Resumen de Ana' })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/c/northwind/structure')
    await userEvent.keyboard('{Escape}')

    await userEvent.click(record.getByRole('link', { name: 'Ana' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/c/northwind/team'))
    expect(router.state.location.search).toMatchObject({ member: 'u-Ana' })
  })

  it('@id:companies-729-5 «Ver N más» leaves the focus on the first person that appears', async () => {
    const names = ['Ana', 'Bea', 'Clara', 'Dani', 'Eva', 'Fede', 'Gema']
    const { record } = await openAccesses({
      here: names.map((name) => personOf(name, 'member')),
      above: [],
    })

    record.getByRole('button', { name: 'Ver 2 más' }).focus()
    await userEvent.keyboard('{Enter}')

    expect(record.getAllByRole('listitem')).toHaveLength(7)
    expect(document.activeElement?.tagName).toBe('LI')
    expect(document.activeElement?.textContent).toContain('Fede')
  })

  it('someone the reader does not see in Equipo has no record to go to', async () => {
    const { record } = await openAccesses()

    expect(await record.findByRole('link', { name: 'Bea' })).toBeTruthy()
    expect(record.getByText('Leo')).toBeTruthy()
    expect(record.queryByRole('link', { name: 'Leo' })).toBeNull()
    expect(record.queryByRole('button', { name: 'Resumen de Leo' })).toBeNull()
  })

  it('someone above has no record to go to while the API does not say that the reader sees them', async () => {
    const [bea] = ACCESSES.above
    const { record } = await openAccesses({
      here: ACCESSES.here,
      above: [{ person: bea?.person, via: bea?.via }],
    })

    expect(record.getByText('Bea')).toBeTruthy()
    expect(record.queryByRole('link', { name: 'Bea' })).toBeNull()
    expect(record.getByRole('link', { name: 'Ana' })).toBeTruthy()
  })
})
