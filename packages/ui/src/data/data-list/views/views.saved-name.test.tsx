import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { VIEWS } from '../../test-support/ui/_shared/sample-views.test-support'
import {
  focusIsBack,
  MINE,
  mountSaved,
  noDialog,
  openNameDialog,
  pressEnter,
  pressEscape,
  snapshot,
} from '../../test-support/ui/_shared/saved-views.test-support'

// Ticket #356, the dialog that asks for a view's name: to save one, to save it as new and to rename it.
const REQUIRED = 'Escribe un nombre para la vista'
const TAKEN = 'Ya hay una vista con ese nombre'

const saving = () => openNameDialog('Guardar vista…', 'Guardar vista')
const renaming = () => openNameDialog('Renombrar vista…', 'Renombrar vista')
// Text typed or pasted at a place of the field, as the browser leaves it: the caret after it.
function put(field: HTMLInputElement, { at, text }: { at: number; text: string }) {
  field.setRangeText(text, at, at, 'end')
  const { value, selectionEnd } = field
  // React hears a change only of a value set from outside its own setter.
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  set?.call(field, value)
  field.setSelectionRange(selectionEnd, selectionEnd)
  fireEvent.input(field)
}

const named = (name: string) => screen.queryByRole('button', { name: `Vista: ${name}` })

it('@id:companies-356-1 saves the table as it is, with the name typed: the new view is the current one, with no changes', async () => {
  const { writes, save, done } = await mountSaved(
    { 'f.role': 'admin', q: 'ana', sort: '-joined', pageSize: '25', page: '2' },
    { saved: [] },
  )
  const { field, type, confirm } = await saving()
  expect(field.value).toBe('')

  type('Mis administradores')
  confirm()

  await noDialog()
  const state = snapshot({ f: { role: ['admin'] }, q: 'ana', sort: '-joined', pageSize: 25 })
  expect(save.mock.calls).toEqual([[{ name: 'Mis administradores', state }]])
  await waitFor(() => expect(named('Mis administradores')).not.toBeNull())
  expect(writes.at(-1)).toMatchObject({ view: 'new-0' })
  expect(Object.keys(writes.at(-1) ?? {}).filter((key) => key !== 'page')).toEqual(['view'])
  await waitFor(() => expect(done).toEqual([{ what: 'saved', dialog: false }]))
  await focusIsBack()
})

it('@id:companies-356-1 Enter saves, and the name goes without the spaces around it', async () => {
  const { save } = await mountSaved({ q: 'ana' })
  const { field, type } = await saving()

  type('  Mis «Ñandús» 漢字 ')
  pressEnter(field)

  await noDialog()
  expect(save).toHaveBeenCalledOnce()
  expect(save.mock.calls[0]?.[0].name).toBe('Mis «Ñandús» 漢字')
})

it('@id:companies-356-1 pressing «Guardar» twice saves one view', async () => {
  const { save } = await mountSaved({ q: 'ana' })
  const { type, confirm } = await saving()

  type('Mis almacenes')
  confirm()
  confirm()

  await noDialog()
  expect(save).toHaveBeenCalledOnce()
})

it('@id:companies-356-1 Esc, «Cancelar» and the × close it with nothing saved and the table as it was', async () => {
  const { save, writes, done } = await mountSaved({ q: 'ana' })
  for (const leave of ['escape', 'cancel', 'close']) {
    const { dialog, type, cancel } = await saving()
    type('Mis almacenes')
    if (leave === 'escape') pressEscape(dialog)
    else if (leave === 'cancel') cancel()
    else fireEvent.click(within(dialog).getByRole('button', { name: 'Cerrar' }))

    await noDialog()
    await focusIsBack()
  }

  // What was typed and left does not come back.
  expect((await saving()).field.value).toBe('')
  expect(save).not.toHaveBeenCalled()
  expect(done).toEqual([])
  expect(writes).toEqual([])
})

it('@id:companies-356-2 the counter says how many of the 40 characters are used, and no name goes over them', async () => {
  const { save } = await mountSaved({ q: 'ana' })
  const { type, confirm, says } = await saving()
  expect(says('0 / 40')).toBe(true)

  type('Mis almacenes')
  expect(says('13 / 40')).toBe(true)
  // By character, as the server counts them, not by UTF-16 unit.
  type('📦📦')
  expect(says('2 / 40')).toBe(true)

  type('a'.repeat(41))
  confirm()

  await Promise.resolve()
  for (const [{ name }] of save.mock.calls) expect(Array.from(name).length).toBeLessThan(41)
})

it('@id:companies-356-2 the counter describes the field, and a full name takes no more, in its middle neither, so its end is not lost', async () => {
  await mountSaved({ q: 'ana' })
  const { dialog, field, type } = await saving()
  type('a'.repeat(40))

  const described = field.getAttribute('aria-describedby')?.split(' ') ?? []
  expect(described).toContain(within(dialog).getByText('40 / 40').id)

  type(`${'a'.repeat(38)}yz`)
  put(field, { at: 2, text: 'b' })
  expect(field.value).toBe(`${'a'.repeat(38)}yz`)
  expect(field.selectionEnd).toBe(2)
  // What fits of a pasted text goes in, and the end stays.
  type(`${'a'.repeat(36)}yz`)
  put(field, { at: 1, text: '📦漢字' })
  expect(field.value).toBe(`a📦漢${'a'.repeat(35)}yz`)
  expect(field.selectionEnd).toBe(4)
})

it('@id:companies-356-2 an emoji is one character of the 40, also the last one', async () => {
  await mountSaved({ q: 'ana' })
  const { field, type, says } = await saving()

  // jsdom does not apply `maxLength` as a browser does: there must be none, since it counts an emoji as two.
  expect(field.maxLength).toBe(-1)
  type('📦'.repeat(30))
  expect(says('30 / 40')).toBe(true)
  type('a'.repeat(39))
  put(field, { at: 39, text: '📦' })
  expect(field.value).toBe(`${'a'.repeat(39)}📦`)
  expect(says('40 / 40')).toBe(true)
})

it('@id:companies-356-2 a letter and its accent put as two characters are one, as the server counts them', async () => {
  await mountSaved({ q: 'ana' })
  const { field, type, says } = await saving()

  type('e\u0301'.repeat(40))
  expect(says('40 / 40')).toBe(true)
  expect(field.value).toBe('\u00e9'.repeat(40))

  type(`${'a'.repeat(38)}z`)
  put(field, { at: 38, text: 'e\u0301' })
  expect(field.value).toBe(`${'a'.repeat(38)}\u00e9z`)
  expect(field.selectionEnd).toBe(39)
})

it('@id:companies-356-2 what is refused after its dialog was left is told apart, once no other is open', async () => {
  const { save, done, failed } = await mountSaved({ q: 'ana' })
  let answer = () => {}
  save.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        answer = () => resolve({ ok: false, error: 'Sin conexión' })
      }),
  )
  const first = await saving()
  first.type('Mis almacenes')
  first.confirm()
  first.cancel()
  await noDialog()
  const second = await saving()

  await act(async () => answer())

  expect(second.says('Sin conexión')).toBe(false)
  expect(failed).toEqual([])
  second.cancel()
  await waitFor(() => expect(failed).toEqual(['Sin conexión']))
  expect(done).toEqual([])
})

it('@id:companies-356-1 a save that ends after its dialog was left does not close the one opened since', async () => {
  const { save, done } = await mountSaved({ q: 'ana' })
  let answer = () => {}
  save.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        answer = () => resolve({ ok: true, id: 'late' })
      }),
  )
  const first = await saving()
  first.type('Mis almacenes')
  first.confirm()
  first.cancel()
  await noDialog()
  const second = await saving()

  await act(async () => answer())

  expect(second.dialog.isConnected).toBe(true)
  second.cancel()
  await waitFor(() => expect(done).toEqual([{ what: 'saved', dialog: false }]))
})

for (const [what, name] of [
  ['empty', ''],
  ['blank', '   '],
] as const)
  it(`@id:companies-356-2 a name left ${what} says it is needed, until something is typed`, async () => {
    const { save } = await mountSaved({ q: 'ana' })
    const { type, confirm, says } = await saving()
    expect(says(REQUIRED)).toBe(false)
    if (name) type(name)

    confirm()

    expect(says(REQUIRED)).toBe(true)
    type('M')
    expect(says(REQUIRED)).toBe(false)
    expect(save).not.toHaveBeenCalled()
  })

for (const [what, name] of [
  ['a saved view', 'mis BAJAS'],
  ['a predefined view', 'INACTIVOS'],
  ['a predefined view, with spaces around', '  Inactivos '],
  ['the home view', 'todos los miembros'],
  ['a predefined view, its accents typed apart', 'ALMACE\u0301N'],
] as const)
  it(`@id:companies-356-2 the name of ${what} is taken, until it changes`, async () => {
    const accented = { id: 'store', label: 'Almac\u00e9n', set: { role: ['member'] } }
    const { save } = await mountSaved({ q: 'ana' }, { predefined: [...VIEWS, accented] })
    const { type, confirm, says } = await saving()

    type(name)
    confirm()

    expect(says(TAKEN)).toBe(true)
    type('Otra')
    expect(says(TAKEN)).toBe(false)
    expect(save).not.toHaveBeenCalled()
  })

it('@id:companies-356-2 what the server refuses is said in the same place, the dialog stays and nothing changes', async () => {
  const error = 'Has hecho muchos cambios seguidos'
  const { writes, done, failed } = await mountSaved({ q: 'ana' }, { error })
  const { dialog, field, type, confirm, says } = await saving()

  type('Mis almacenes')
  confirm()

  expect(await within(dialog).findByText(error)).toBeTruthy()
  expect(field.value).toBe('Mis almacenes')
  type('Mis almacenes 2')
  expect(says(error)).toBe(false)
  expect(writes).toEqual([])
  expect(done).toEqual([])
  expect(failed).toEqual([])
})

it('@id:companies-356-3 «Guardar como nueva…» saves another view and leaves the first as it was', async () => {
  const { writes, save, update, done } = await mountSaved({ view: 'mine', q: 'ana' })
  const { field, type, confirm } = await openNameDialog('Guardar como nueva…', 'Guardar vista')
  expect(field.value).toBe('')

  type('Mis bajas de Ana')
  confirm()

  await noDialog()
  const state = { ...MINE.state, q: 'ana' }
  expect(save.mock.calls).toEqual([[{ name: 'Mis bajas de Ana', state }]])
  expect(update).not.toHaveBeenCalled()
  await waitFor(() => expect(named('Mis bajas de Ana')).not.toBeNull())
  expect(writes.at(-1)).toEqual({ view: 'new-1' })
  await waitFor(() => expect(done).toEqual([{ what: 'saved', dialog: false }]))
})

it('@id:companies-356-3 «Guardar como nueva…» can not take the name of the view it comes from', async () => {
  const { save } = await mountSaved({ view: 'mine', q: 'ana' })
  const { type, confirm, says } = await openNameDialog('Guardar como nueva…', 'Guardar vista')

  type('Mis bajas')
  confirm()

  expect(says(TAKEN)).toBe(true)
  expect(save).not.toHaveBeenCalled()
})

it('@id:companies-356-3 renaming opens with the name selected, and changes only the name', async () => {
  const { writes, update, done } = await mountSaved({ view: 'mine', q: 'ana' })
  const { field, type, confirm } = await renaming()
  expect(field.value).toBe('Mis bajas')
  await waitFor(() => expect(document.activeElement).toBe(field))
  expect([field.selectionStart, field.selectionEnd]).toEqual([0, 'Mis bajas'.length])

  type('Mis inactivos')
  confirm()

  await noDialog()
  expect(update.mock.calls).toEqual([[{ id: 'mine', name: 'Mis inactivos' }]])
  // The changes not saved are still there.
  await waitFor(() => expect(named('Mis inactivos, editada')).not.toBeNull())
  for (const written of writes) expect(written).toEqual({ view: 'mine', q: 'ana' })
  await waitFor(() => expect(done).toEqual([{ what: 'renamed', dialog: false }]))
  await focusIsBack()
})

it('@id:companies-356-2 renaming takes its own name with another case, but not another view’s', async () => {
  const other = { ...MINE, id: 'other', name: 'Mis altas' }
  const { update } = await mountSaved({ view: 'mine' }, { saved: [MINE, other] })
  const { dialog, type, confirm, says } = await renaming()

  type('MIS ALTAS')
  confirm()
  expect(says(TAKEN)).toBe(true)
  type('MIS bajas')
  fireEvent.click(within(dialog).getByRole('button', { name: 'Guardar' }))

  await noDialog()
  expect(update.mock.calls).toEqual([[{ id: 'mine', name: 'MIS bajas' }]])
})
