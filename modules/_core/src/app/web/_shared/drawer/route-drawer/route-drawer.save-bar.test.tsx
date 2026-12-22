import { cleanup, configure, waitFor, within } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../i18n/i18n'
import { dialog, openPage, PAGE } from '../../testing/_shared/route-drawer.test-support'

// Ticket #369: the type and the save bar of the drawer in the URL.

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

afterEach(() => {
  cleanup()
  window.history.replaceState(null, '', '/')
})

describe('the type and the save bar of the drawer in the URL', () => {
  it('a dirty form passes its type and the docked save bar with the texts of common', async () => {
    openPage({ path: `${PAGE}?item=7`, dirty: true, type: 'form', bar: true })

    const open = await dialog()
    const bar = within(open).getByRole('region', { name: 'Cambios sin guardar' })

    expect(within(bar).getByRole('button', { name: 'Cancelar' })).toBeTruthy()
    expect(within(bar).getByRole('button', { name: 'Guardar cambios' })).toBeTruthy()
  })

  it('a save bar with a form id passes it: the save button submits that form', async () => {
    openPage({ path: `${PAGE}?item=7`, dirty: true, type: 'form', bar: 'alta' })

    const save = within(await dialog()).getByRole('button', { name: 'Guardar cambios' })

    expect([save.getAttribute('type'), save.getAttribute('form')]).toEqual(['submit', 'alta'])
  })

  it('a save bar with its own labels replaces only those texts', async () => {
    openPage({
      path: `${PAGE}?item=7`,
      dirty: true,
      type: 'form',
      bar: true,
      barLabels: { save: 'Crear unidad' },
    })

    const bar = within(await dialog()).getByRole('region', { name: 'Cambios sin guardar' })
    expect(within(bar).getByRole('button', { name: 'Crear unidad' })).toBeTruthy()
    expect(within(bar).getByRole('button', { name: 'Cancelar' })).toBeTruthy()
    expect(within(bar).queryByRole('button', { name: 'Guardar cambios' })).toBeNull()
  })

  it('a clean form with a save bar has no foot yet', async () => {
    openPage({ path: `${PAGE}?item=7`, type: 'form', bar: true })

    const open = await dialog()

    expect(within(open).queryByRole('region', { name: 'Cambios sin guardar' })).toBeNull()
    expect(within(open).queryByRole('button', { name: 'Cancelar' })).toBeNull()
  })

  it('a record passes its type and shows no bar, even dirty', async () => {
    openPage({ path: `${PAGE}?item=7`, dirty: true, type: 'record', bar: true })

    const open = await dialog()

    expect(within(open).queryByRole('region', { name: 'Cambios sin guardar' })).toBeNull()
    await waitFor(() =>
      expect(document.activeElement).toBe(within(open).getByRole('heading', { level: 2 })),
    )
  })

  it('a form with no save bar keeps its footer', async () => {
    openPage({ path: `${PAGE}?item=7`, dirty: true, type: 'form' })

    const open = await dialog()

    expect(within(open).getByRole('button', { name: 'Cancelar' })).toBeTruthy()
    expect(within(open).queryByRole('region', { name: 'Cambios sin guardar' })).toBeNull()
  })

  it('readOnly passes through: a dirty read-only form has no bar', async () => {
    openPage({ path: `${PAGE}?item=7`, dirty: true, type: 'form', bar: true, readOnly: true })

    const open = await dialog()

    expect(within(open).queryByRole('region', { name: 'Cambios sin guardar' })).toBeNull()
  })
})
