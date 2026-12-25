import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { ALL, openViews } from '../../test-support/ui/_shared/sample-views.test-support'
import {
  chooseAction,
  focusIsBack,
  MINE,
  mountSaved,
  noDialog,
  pressEscape,
} from '../../test-support/ui/_shared/saved-views.test-support'

// Ticket #356, E4: «Eliminar vista» asks before it deletes, and then the table is in its home view.
async function asked() {
  await chooseAction('Eliminar vista')
  const dialog = await screen.findByRole('alertdialog', { name: '¿Eliminar la vista «Mis bajas»?' })
  const press = (name: string) => fireEvent.click(within(dialog).getByRole('button', { name }))

  return { dialog, press }
}

const named = (name: string) => screen.queryByRole('button', { name: `Vista: ${name}` })

it.fails('@id:companies-356-4 says which view goes and what does not change; «Cancelar» and Esc leave it', async () => {
  const { remove, writes, done } = await mountSaved({ view: 'mine' })
  for (const leave of ['cancel', 'escape']) {
    const { dialog, press } = await asked()
    expect(
      within(dialog).getByText(
        'Se quita de tus vistas guardadas. Los datos de la tabla no cambian.',
      ),
    ).toBeTruthy()
    if (leave === 'cancel') press('Cancelar')
    else pressEscape(dialog)

    await noDialog()
    await focusIsBack()
  }

  expect(remove).not.toHaveBeenCalled()
  expect(writes).toEqual([])
  expect(done).toEqual([])
  expect(named('Mis bajas')).not.toBeNull()
})

it.fails('@id:companies-356-4 «Eliminar» deletes it, its changes with it, and goes to the home view', async () => {
  const other = { ...MINE, id: 'other', name: 'Mis altas' }
  const { remove, writes, done } = await mountSaved(
    { view: 'mine', q: 'ana' },
    { saved: [MINE, other] },
  )
  const { press } = await asked()

  press('Eliminar')

  await noDialog()
  expect(remove.mock.calls).toEqual([['mine']])
  await waitFor(() => expect(named(ALL)).not.toBeNull())
  expect(writes.at(-1)).toEqual({})
  await waitFor(() => expect(done).toEqual([{ what: 'deleted', dialog: false }]))
  await focusIsBack()
  const saved = within(await openViews()).getByRole('group', { name: 'Guardadas' })
  expect(within(saved).getAllByRole('menuitemradio')).toHaveLength(1)
  expect(saved.textContent).toContain('Mis altas')
})

it.fails('@id:companies-356-4 deleting the last one leaves no «Guardadas», and the button is only its icon again', async () => {
  await mountSaved({ view: 'mine' })
  const { press } = await asked()

  press('Eliminar')

  await noDialog()
  const views = await screen.findByRole('button', { name: 'Vistas' })
  expect(views.textContent).toBe('')
  expect(within(await openViews()).queryByRole('group', { name: 'Guardadas' })).toBeNull()
})
