// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
import { cleanup, configure, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../../../../_shared/i18n/i18n'
import { problem, renderApp } from '../../../../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../../../../_shared/testing/_shared/warm-app'
import { NORTHWIND_TREE, structureApi } from '../../structure.page.test-support'

// Ticket #617: the types of the core, by their key in the API and by their name and icon on screen.

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(cleanup)

const TREE = [
  ...NORTHWIND_TREE,
  { ...NORTHWIND_TREE[3], id: 'muelle', parentId: 'almacen', name: 'Muelle', kind: 'Zona' },
]

// The page with a record open, and what its PATCH sent.
function open(unit: string, patched: () => Response = () => Response.json({ changes: [] })) {
  const sent: unknown[] = []
  const answer = structureApi({ items: TREE })
  renderApp({
    path: `/c/northwind/structure?unit=${unit}`,
    answer: async (request) => {
      if (request.method !== 'PATCH') return answer(request)
      sent.push(await request.json())

      return patched()
    },
  })

  return sent
}
const kindField = async (name: string) =>
  within(await screen.findByRole('dialog', { name })).getByRole<HTMLInputElement>('combobox', {
    name: 'Tipo',
  })
const write = async (field: HTMLInputElement, text: string) => {
  await userEvent.clear(field)
  await userEvent.type(field, `${text}{Enter}`)
}

describe('the type of a unit', () => {
  it('@id:companies-617-2 shows a core type by its name, with its icon, in its row and its record', async () => {
    renderApp({ path: '/c/northwind/structure', answer: structureApi({ items: TREE }) })
    await screen.findByRole('link', { name: 'Sede Sur' })

    expect(screen.getAllByText('Sede').every((badge) => badge.querySelector('svg'))).toBe(true)
    expect(screen.getByText('Área').querySelector('svg')).toBeTruthy()
    expect(screen.getByText('Zona').querySelector('svg')).toBeNull()
    await userEvent.click(screen.getByRole('link', { name: 'Almacén Norte' }))

    const record = await screen.findByRole('dialog', { name: 'Almacén Norte' })
    expect(within(record).getByText('Área · dentro de Sede Norte')).toBeTruthy()
  })

  it('@id:companies-617-3 offers the core types that can go there, then the ones of its own in use', async () => {
    open('almacen')

    await userEvent.click(await kindField('Almacén Norte'))

    const options = await screen.findAllByRole('option')
    expect(options.map((option) => option.textContent)).toEqual([
      'Área',
      'Equipo',
      'Edificio',
      'Almacén',
      'Zona',
    ])
    expect(options.map((option) => option.querySelector('svg') !== null)).toEqual([
      true,
      true,
      true,
      true,
      false,
    ])
  })

  it('@id:companies-617-2 «edificio» typed by hand is sent and stays as «Edificio»', async () => {
    const sent = open('almacen')
    const field = await kindField('Almacén Norte')

    await write(field, 'edificio')

    expect(await screen.findByText('Tipo guardado')).toBeTruthy()
    expect(sent).toEqual([{ kind: 'edificio' }])
    expect(field.value).toBe('Edificio')
  })

  it('an API older than the web, which does not say what it wrote, saves with no «Deshacer»', async () => {
    open('almacen', () => Response.json({}))

    await write(await kindField('Almacén Norte'), 'Edificio')

    const toast = (await screen.findByText('Tipo guardado')).closest('[role=status]')
    expect(within(toast as HTMLElement).queryByRole('button', { name: 'Deshacer' })).toBeNull()
  })

  it('@id:companies-613-8 no type at all stays in the field with its error, and is not sent', async () => {
    const sent = open('almacen')
    const field = await kindField('Almacén Norte')

    await write(field, '')

    expect(await screen.findByText('Escribe un tipo.')).toBeTruthy()
    expect(field.value).toBe('')
    expect(sent).toEqual([])
  })

  it('@id:companies-617-4 «Sede» inside a unit says why it cannot, and is not sent', async () => {
    const sent = open('muelle')
    const field = await kindField('Muelle')

    await write(field, 'Sede')

    expect(await screen.findByText('"Sede" no puede ir dentro de Almacén Norte.')).toBeTruthy()
    expect(field.value).toBe('Sede')
    expect(sent).toEqual([])
  })

  it('@id:companies-617-4 what only the API knows cannot go there stays in the field too', async () => {
    open('muelle', () => problem({ status: 409, code: 'companies.unit_kind_misplaced' }))
    const field = await kindField('Muelle')

    await write(field, 'Edificio')

    expect(await screen.findByText('Ese tipo de unidad no puede ir ahí dentro.')).toBeTruthy()
    expect(field.value).toBe('Edificio')
  })
})
