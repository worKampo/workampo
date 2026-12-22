// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
import { cleanup, configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../../_shared/i18n/i18n'
import { renderApp } from '../../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../../_shared/testing/_shared/warm-app'
import { NORTHWIND_TREE, structureApi } from './structure.page.test-support'

// Ticket #73: what the deactivate dialog and «Reactivar» do while their request is still out.

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(cleanup)

const title = () => screen.findByRole('heading', { level: 1, name: 'Estructura' })

function gate() {
  let release = () => {}
  const open = new Promise<void>((resolve) => {
    release = resolve
  })

  return { open, release }
}

describe('the deactivate dialog with its request out', () => {
  it('@id:companies-73-13 asks once however many times «Desactivar» is pressed, and ignores cancelling', async () => {
    const asked: string[] = []
    const door = gate()
    renderApp({
      path: '/c/northwind/structure',
      answer: structureApi({
        asked,
        deactivated: async () => {
          await door.open
          return Response.json({})
        },
      }),
    })
    await title()
    await userEvent.click(await screen.findByRole('button', { name: 'Acciones de Sede Norte' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Desactivar…' }))
    const dialog = await screen.findByRole('alertdialog', { name: '¿Desactivar Sede Norte?' })
    await within(dialog).findByText(/dejan de dar acceso/)

    const submit = within(dialog).getByRole('button', { name: 'Desactivar' })
    await userEvent.click(submit)
    await userEvent.click(submit)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }))

    expect(screen.getByRole('alertdialog')).toBeTruthy()
    expect(asked.filter((call) => call.endsWith('/deactivate'))).toHaveLength(1)

    door.release()

    expect(await screen.findByText('Sede Norte desactivada')).toBeTruthy()
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
  })
})

describe('«Reactivar» twice in a row', () => {
  it('@id:companies-73-14 says each result, not only the last one', async () => {
    const doors = new Map([
      ['norte', gate()],
      ['sur', gate()],
    ])
    renderApp({
      path: '/c/northwind/structure',
      answer: structureApi({
        items: NORTHWIND_TREE.map((unit) =>
          ['norte', 'almacen', 'sur'].includes(String(unit.id))
            ? { ...unit, isActive: false }
            : unit,
        ),
        reactivation: async (id) => {
          await doors.get(id)?.open
          return Response.json({})
        },
      }),
    })
    await title()
    await userEvent.click(await screen.findByRole('button', { name: /Unidades activas/ }))
    await userEvent.click(await screen.findByRole('radio', { name: /Unidades desactivadas/ }))
    for (const name of ['Sede Norte', 'Sede Sur']) {
      await userEvent.click(await screen.findByRole('button', { name: `Acciones de ${name}` }))
      const menu = await screen.findByRole('menu')
      await userEvent.click(within(menu).getByRole('menuitem', { name: 'Reactivar' }))
    }
    // One toast at a time: each answer, in its turn, says its own unit.
    doors.get('norte')?.release()
    expect(await screen.findByText('Sede Norte vuelve a estar activa')).toBeTruthy()
    doors.get('sur')?.release()
    expect(await screen.findByText('Sede Sur vuelve a estar activa')).toBeTruthy()
  })
})
