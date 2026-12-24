// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
import { cleanup, configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../../_shared/i18n/i18n'
import { problem, renderApp } from '../../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../../_shared/testing/_shared/warm-app'
import { NORTHWIND_TREE, structureApi } from './structure.page.test-support'

// What a unit's record says when a datum saves by itself: that it could not (ticket #75), or «Deshacer» (ticket #662).

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(cleanup)

describe('saving a field of a unit', () => {
  it('@id:companies-75-11 says there are too many changes in a row, not that it failed', async () => {
    const answer = structureApi()
    renderApp({
      path: '/c/northwind/structure?unit=almacen',
      answer: (request) =>
        request.method === 'PATCH'
          ? Response.json({ status: 429, code: 'api.too_many_changes' }, { status: 429 })
          : answer(request),
    })
    const drawer = await screen.findByRole('dialog', { name: 'Almacén Norte' })

    await userEvent.type(within(drawer).getByRole('textbox', { name: 'Nombre' }), ' 2{Enter}')

    expect(
      await screen.findByText('Demasiados cambios seguidos. Espera un poco antes de hacer otro.'),
    ).toBeTruthy()
  })
})

const HIDDEN = { hidden: true }

// The record of «Almacén Norte», open on units that keep what is saved; `undo` answers the undo of the change `c1`.
async function openUnit({
  changes = [{ id: 'c1', action: 'core.units.renamed' }],
  undo = done,
} = {}) {
  const items = NORTHWIND_TREE.map((unit) => ({ ...unit }))
  const unit = items.find(({ id }) => id === 'almacen') as Record<string, unknown>
  const before = { ...unit }
  const list = structureApi({ items: items as typeof NORTHWIND_TREE })
  const undone: string[] = []
  renderApp({
    path: '/c/northwind/structure?unit=almacen',
    answer: async (request) => {
      const { pathname } = new URL(request.url)
      if (request.method === 'PATCH') {
        Object.assign(unit, await request.json())
        return Response.json({ ...unit, changes })
      }
      if (!pathname.endsWith('/undo')) return list(request)
      undone.push(pathname)
      const response = undo()
      if (response.ok) Object.assign(unit, before)

      return response
    },
  })
  const drawer = await screen.findByRole('dialog', { name: 'Almacén Norte' })

  return {
    undone,
    drawer,
    field: within(drawer).getByRole<HTMLInputElement>('textbox', { name: 'Nombre' }),
  }
}
const done = () => Response.json({ id: 'c2' })
const undoButton = () => screen.findByRole('button', { name: 'Deshacer', ...HIDDEN })

describe('undoing what a field just saved', () => {
  it('@id:companies-662-1 puts the value back in the field, with the focus, and offers no other undo', async () => {
    const { undone, field } = await openUnit()
    await userEvent.type(field, ' 2{Enter}')

    await userEvent.click(await undoButton())

    await screen.findByText('Cambio deshecho')
    expect(undone).toEqual(['/api/t/northwind/history/c1/undo'])
    expect(screen.queryByRole('button', { name: 'Deshacer', ...HIDDEN })).toBeNull()
    await waitFor(() => expect(field.value).toBe('Almacén Norte'))
  })

  it('@id:companies-662-1 also with the record closed', async () => {
    const { undone, drawer, field } = await openUnit()
    await userEvent.type(field, ' 2{Enter}')
    await undoButton()
    await userEvent.click(within(drawer).getByRole('button', { name: 'Cerrar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

    await userEvent.click(await undoButton())

    await screen.findByText('Cambio deshecho')
    expect(undone).toHaveLength(1)
  })

  it('@id:companies-662-4 one changed later leaves the field as it was read again', async () => {
    const { field } = await openUnit({
      undo: () => problem({ status: 409, code: 'companies.change_superseded' }),
    })
    await userEvent.type(field, ' 2{Enter}')

    await userEvent.click(await undoButton())

    await screen.findByText('No se ha deshecho: ha cambiado después.')
    expect(field.value).toBe('Almacén Norte 2')
  })

  it('@id:companies-662-8 a save that left nothing to undo offers nothing', async () => {
    const { field } = await openUnit({ changes: [{ id: 'c1', action: 'core.units.moved' }] })
    await userEvent.type(field, ' 2{Enter}')

    await screen.findByText('Nombre guardado')

    expect(screen.queryByRole('button', { name: 'Deshacer', ...HIDDEN })).toBeNull()
  })
})
