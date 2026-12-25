import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import {
  ALL,
  checked,
  chooseView,
  openViews,
} from '../../test-support/ui/_shared/sample-views.test-support'
import {
  chooseAction,
  focusIsBack,
  isOff,
  itemOf,
  MINE,
  mountSaved,
  snapshot,
  sortByRole,
} from '../../test-support/ui/_shared/saved-views.test-support'

// Ticket #356, the menu of the views button with the views a person saved: its groups, its items and when each is off.
const FULL = 'Has llegado al máximo de vistas guardadas de esta tabla'

const items = (menu: HTMLElement) => within(menu).queryAllByRole('menuitem')
const named = (name: string) => screen.queryByRole('button', { name: `Vista: ${name}` })

// An item that is off: pressing it opens nothing and the menu stays.
async function expectOff(menu: HTMLElement, name: string) {
  expect(isOff(itemOf(menu, name))).toBe(true)
  fireEvent.click(itemOf(menu, name))
  fireEvent.keyDown(itemOf(menu, name), { key: 'Enter' })

  expect(menu.isConnected).toBe(true)
  expect(screen.queryByRole('dialog')).toBeNull()
}

it.fails('@id:companies-356-1 the saved views have a group of their own, after the predefined ones, with the current one checked', async () => {
  await mountSaved({ view: 'mine' })

  const menu = await openViews()

  expect(within(menu).getAllByRole('group')).toEqual([
    within(menu).getByRole('group', { name: 'Predefinidas' }),
    within(menu).getByRole('group', { name: 'Guardadas' }),
  ])
  const mine = within(within(menu).getByRole('group', { name: 'Guardadas' })).getAllByRole(
    'menuitemradio',
  )
  expect(mine).toHaveLength(1)
  expect(mine[0]?.textContent).toContain('Mis bajas')
  expect(
    within(menu)
      .getAllByRole('menuitemradio')
      .map((item) => checked(item)),
  ).toEqual(['false', 'false', 'false', 'true'])
})

it.fails('@id:companies-356-1 with none saved there is no «Guardadas», but the view can be saved', async () => {
  await mountSaved({}, { saved: [] })

  const menu = await openViews()

  expect(within(menu).queryByRole('group', { name: 'Guardadas' })).toBeNull()
  expect(items(menu).map((item) => item.textContent)).toEqual(['Guardar vista…'])
})

it.fails('@id:companies-356-1 a list whose menu has no `save`, or whose screen gives no saved views, does not offer to save', async () => {
  const shown = await mountSaved({ q: 'ana' })
  expect(itemOf(await openViews(), 'Guardar vista…')).toBeTruthy()
  shown.unmount()

  for (const options of [{ config: { menu: ['reset' as const] } }, { without: true }]) {
    const view = await mountSaved({ q: 'ana' }, options)
    expect(items(await openViews()).map((item) => item.textContent)).toEqual(['Restablecer vista'])
    view.unmount()
  }
})

it.fails('@id:companies-356-1 on a predefined view «Guardar vista…» is off until something changes; it is never renamed nor deleted', async () => {
  const shown = await mountSaved({ view: 'inactive' })
  const menu = await openViews()
  expect(items(menu).map((item) => item.textContent)).toEqual(['Guardar vista…'])
  await expectOff(menu, 'Guardar vista…')
  shown.unmount()

  await mountSaved({ view: 'inactive', q: 'ana' })

  const edited = await openViews()
  expect(items(edited).map((item) => item.textContent)).toEqual([
    'Guardar vista…',
    'Restablecer vista',
  ])
  expect(isOff(itemOf(edited, 'Guardar vista…'))).toBe(false)
})

it.fails('@id:companies-356-3 on a saved view with no changes, saving is off; renaming and deleting are not', async () => {
  const { save, update } = await mountSaved({ view: 'mine' })

  const menu = await openViews()

  expect(items(menu).map((item) => item.textContent)).toEqual([
    'Guardar cambios',
    'Guardar como nueva…',
    'Renombrar vista…',
    'Eliminar vista',
  ])
  expect(items(menu).map(isOff)).toEqual([true, true, false, false])
  await expectOff(menu, 'Guardar cambios')
  await expectOff(menu, 'Guardar como nueva…')
  expect(save).not.toHaveBeenCalled()
  expect(update).not.toHaveBeenCalled()
})

it.fails('@id:companies-356-3 with changes every item is on, in its order and with its icon; «Eliminar vista» is the last one, in red', async () => {
  await mountSaved({ view: 'mine', q: 'ana' })

  const menu = await openViews()

  expect(items(menu).map((item) => item.textContent)).toEqual([
    'Guardar cambios',
    'Guardar como nueva…',
    'Renombrar vista…',
    'Restablecer vista',
    'Eliminar vista',
  ])
  expect(items(menu).map(isOff)).toEqual([false, false, false, false, false])
  for (const item of items(menu)) expect(item.querySelector('svg')).not.toBeNull()
  expect(items(menu).map((item) => item.className.split(' ').includes('text-neg'))).toEqual([
    false,
    false,
    false,
    false,
    true,
  ])
})

it.fails('@id:companies-356-8 at the cap a view can not be saved, even with changes, and its tooltip and description say why', async () => {
  const { save } = await mountSaved({ q: 'ana' }, { full: true })
  const menu = await openViews()
  const item = itemOf(menu, 'Guardar vista…')

  await expectOff(menu, 'Guardar vista…')

  act(() => item.focus())
  expect((await screen.findByRole('tooltip', {}, { timeout: 5000 })).textContent).toBe(FULL)
  const described = (item.getAttribute('aria-describedby') ?? '').split(' ')
  expect(described.map((id) => document.getElementById(id)?.textContent)).toContain(FULL)
  expect(save).not.toHaveBeenCalled()
}, 15_000)

it.fails('@id:companies-356-8 at the cap a saved view keeps its changes, but not as a new one', async () => {
  const { update } = await mountSaved({ view: 'mine', q: 'ana' }, { full: true })
  const menu = await openViews()

  expect(items(menu).map(isOff)).toEqual([false, true, false, false, false])
  await expectOff(menu, 'Guardar como nueva…')
  fireEvent.click(itemOf(menu, 'Guardar cambios'))

  await waitFor(() => expect(update).toHaveBeenCalledOnce())
})

it.fails('@id:companies-356-1 with a view saved the button says the name at home too', async () => {
  const shown = await mountSaved({}, { saved: [] })
  expect(screen.getByRole('button', { name: 'Vistas' }).textContent).toBe('')
  shown.unmount()

  await mountSaved()

  expect(named(ALL)?.textContent).toContain(ALL)
  expect(screen.queryByRole('button', { name: 'Quitar la vista' })).toBeNull()
})

it.fails('@id:companies-356-1 choosing a saved view brings everything it keeps, with no changes', async () => {
  const state = snapshot({ q: 'ana', sort: '-joined', pageSize: 25, f: { active: ['no'] } })
  const { writes } = await mountSaved({}, { saved: [{ ...MINE, state }] })

  await chooseView('Mis bajas')

  expect(writes.at(-1)).toEqual({ view: 'mine' })
  expect(named('Mis bajas')).not.toBeNull()
  expect(screen.getByRole<HTMLInputElement>('searchbox').value).toBe('ana')
  expect(screen.getByRole<HTMLSelectElement>('combobox', { name: 'Filas por página' }).value).toBe(
    '25',
  )
  expect(screen.getByRole('columnheader', { name: 'Alta' }).getAttribute('aria-sort')).toBe(
    'descending',
  )
})

it.fails('@id:companies-356-3 «Guardar cambios» keeps the view as it is now, under its name, and it has no changes', async () => {
  const { writes, update, save, done } = await mountSaved({ view: 'mine' })
  sortByRole()
  expect(named('Mis bajas, editada')).not.toBeNull()

  await chooseAction('Guardar cambios')

  await waitFor(() => expect(done).toEqual([{ what: 'saved', dialog: false }]))
  expect(update.mock.calls).toEqual([[{ id: 'mine', state: { ...MINE.state, sort: 'role' } }]])
  expect(save).not.toHaveBeenCalled()
  await waitFor(() => expect(named('Mis bajas')).not.toBeNull())
  expect(writes.at(-1)).toMatchObject({ view: 'mine' })
  await focusIsBack()
})

it.fails('@id:companies-356-3 «Restablecer vista» goes back to what was saved', async () => {
  const { writes } = await mountSaved({ view: 'mine', q: 'ana', sort: 'role', 'f.active': '' })

  await chooseAction('Restablecer vista')

  expect(writes.at(-1)).toEqual({ view: 'mine' })
  expect(named('Mis bajas')).not.toBeNull()
})

it.fails('@id:companies-356-5 a `view=` the person does not have is the home view, with no error', async () => {
  await mountSaved({ view: 'somebody-elses' })

  expect(named(ALL)).not.toBeNull()
  expect(screen.getAllByRole('row')).toHaveLength(7)
})

it.fails('@id:companies-356-7 a view that filters by a value and names a column that no longer exist opens with the rest', async () => {
  const state = snapshot({
    f: { role: ['ghost'], active: ['no'] },
    hidden: ['ghost', 'email'],
    sort: 'ghost',
  })
  await mountSaved({ view: 'mine' }, { saved: [{ ...MINE, state }] })

  expect(named('Mis bajas')).not.toBeNull()
  expect(screen.getByRole('button', { name: 'Filtros de la vista: Inactivo' })).toBeTruthy()
  expect(screen.getAllByRole('columnheader')).toHaveLength(4)
})
