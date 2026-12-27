// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
import { cleanup, configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../../_shared/i18n/i18n'
import { renderApp } from '../../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../../_shared/testing/_shared/warm-app'
import { access, accessesApi, openAccesses } from './record/record.test-support'
import { ANA, LUCIA, NORTE, PAU } from './team.page.test-support'

// Ticket #413: the list of Equipo while the accesses of a person change.

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(cleanup)

const TWO = [access('member', 'norte'), access('viewer', 'sur')]

describe('«Dar acceso…» of a row', () => {
  it('@id:companies-413-15 opens the record on its accesses with the block open; opening it again does not', async () => {
    const { answer } = accessesApi({ roles: TWO })
    const { router } = renderApp({ path: '/c/northwind/team', answer })
    await userEvent.click(await screen.findByRole('button', { name: 'Acciones de Ana' }))

    await userEvent.click(await screen.findByRole('menuitem', { name: 'Dar acceso…' }))

    const record = within(await screen.findByRole('dialog', { name: 'Ana' }))
    const tab = await record.findByRole('tab', { name: 'Accesos (2)' })
    expect(tab.getAttribute('aria-selected')).toBe('true')
    const block = within(await record.findByRole('group', { name: 'Dar acceso' }))
    await waitFor(() => expect(document.activeElement).toBe(block.getByLabelText('Rol')))

    await userEvent.click(screen.getByRole('button', { name: 'Cerrar' }))
    await waitFor(() => expect(router.state.location.search).not.toHaveProperty('member'))
    await userEvent.click(await screen.findByRole('link', { name: 'Ana' }))
    await userEvent.click(await screen.findByRole('tab', { name: 'Accesos (2)' }))

    expect(await screen.findByRole('button', { name: 'Dar acceso' })).toBeTruthy()
    expect(screen.queryByRole('group', { name: 'Dar acceso' })).toBeNull()
  })
})

describe('a row after its accesses change', () => {
  const MEMBER = { ...ANA, access: { roleKey: 'member', unit: NORTE } }

  // The list stops sending Ana once something changes.
  async function openFiltered(search: string, stays = false) {
    let hasChanged = false
    const opened = await openAccesses({
      roles: TWO,
      search,
      answer: () => {
        hasChanged = true

        return undefined
      },
      list: () => {
        const items = hasChanged && !stays ? [LUCIA, PAU] : [LUCIA, MEMBER, PAU]

        return Response.json({ items, total: items.length, counts: {} })
      },
    })

    return { ...opened, changed: () => hasChanged }
  }
  const setRole = (record: Awaited<ReturnType<typeof openAccesses>>['record'], unit: string) =>
    userEvent.selectOptions(
      record.getByRole('combobox', { name: `Rol en ${unit}` }),
      'Administrador',
    )
  const names = () =>
    screen
      .getAllByRole('row', { hidden: true })
      .flatMap((row) => within(row).queryAllByRole('link', { hidden: true }))
      .map((link) => link.textContent)

  it('that no longer matches stays in its place, marked, and the toast says so', async () => {
    const { record } = await openFiltered('&f.role=member')

    await setRole(record, 'Sede Norte')

    expect(
      await screen.findByText(
        'Ana es ahora Administrador en Sede Norte. Ana ya no coincide con los filtros: sigue en la lista hasta que cambies la vista.',
      ),
    ).toBeTruthy()
    expect(await screen.findByText('No coincide con los filtros')).toBeTruthy()
    expect(names()).toEqual(['Lucía', 'Ana', 'Pau'])
  })

  it('that still matches by another of its accesses gets the usual toast and no mark', async () => {
    const { record } = await openFiltered('&f.unit=sur', true)

    await setRole(record, 'Sede Norte')

    expect(await screen.findByText('Ana es ahora Administrador en Sede Norte')).toBeTruthy()
    expect(screen.queryByText('No coincide con los filtros')).toBeNull()
  })
})
