import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { expect, it, type Mock } from 'vitest'
import { openViews } from '../../test-support/ui/_shared/sample-views.test-support'
import {
  chooseAction,
  focusIsBack,
  MINE,
  mountSaved,
  noDialog,
  openNameDialog,
  sortByRole,
} from '../../test-support/ui/_shared/saved-views.test-support'

// Ticket #356: what the server answers late, when the person has gone on with something else.

const named = (name: string) => screen.queryByRole('button', { name: `Vista: ${name}` })

type Answer = { ok: true; id: string } | { ok: false; error: string }

// Makes the next call wait until it is let go, and then answer: what the server does by itself, or `instead`.
function holdNext<Args extends unknown[]>(
  mock: Mock<(...args: Args) => Promise<Answer>>,
  instead?: Answer,
) {
  const now = mock.getMockImplementation()
  let release = () => {}
  const held = new Promise<void>((resolve) => {
    release = resolve
  })
  mock.mockImplementationOnce(async (...args) => {
    await held
    if (instead || !now) return instead ?? { ok: false, error: 'nothing to hold' }

    return now(...args)
  })

  return () => act(async () => release())
}

async function chooseView(name: string) {
  await focusIsBack()
  const menu = await openViews()
  fireEvent.click(within(menu).getByRole('menuitemradio', { name: new RegExp(`^${name}`) }))
  await waitFor(() => expect(named(name)).not.toBeNull())
}

it('@id:companies-356-3 a save that ends late does not take the person out of the view they chose since, even one that shows the same', async () => {
  const twin = { ...MINE, id: 'twin', name: 'Las del jefe', state: { ...MINE.state, sort: 'role' } }
  const { update, writes, done } = await mountSaved({ view: 'mine' }, { saved: [MINE, twin] })
  sortByRole()
  const answer = holdNext(update)
  await chooseAction('Guardar cambios')
  await chooseView('Las del jefe')

  await answer()

  await waitFor(() => expect(done).toEqual([{ what: 'saved', dialog: false }]))
  expect(named('Las del jefe')).not.toBeNull()
  expect(writes.at(-1)).toMatchObject({ view: 'twin' })
})

it('@id:companies-356-4 a view deleted late does not take the person out of the one they chose since', async () => {
  const other = { ...MINE, id: 'other', name: 'Mis altas' }
  const { remove, writes, done } = await mountSaved({ view: 'mine' }, { saved: [MINE, other] })
  const answer = holdNext(remove)
  await chooseAction('Eliminar vista')
  const dialog = await screen.findByRole('alertdialog')
  fireEvent.click(within(dialog).getByRole('button', { name: 'Eliminar' }))
  fireEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }))
  await noDialog()
  await chooseView('Mis altas')

  await answer()

  await waitFor(() => expect(done).toEqual([{ what: 'deleted', dialog: false }]))
  expect(named('Mis altas')).not.toBeNull()
  expect(writes.at(-1)).toMatchObject({ view: 'other' })
})

it('@id:companies-356-2 every answer that came while a dialog was open is told once it is left', async () => {
  const { save, done, failed } = await mountSaved({ q: 'ana' })
  const answers = [
    holdNext(save, { ok: false, error: 'Sin conexión' }),
    holdNext(save, { ok: true, id: 'late' }),
  ]
  for (const name of ['Una', 'Otra']) {
    const { type, confirm, cancel } = await openNameDialog('Guardar vista…', 'Guardar vista')
    type(name)
    confirm()
    cancel()
    await noDialog()
  }
  const last = await openNameDialog('Guardar vista…', 'Guardar vista')

  for (const answer of answers) await answer()

  expect([done, failed]).toEqual([[], []])
  last.cancel()
  await waitFor(() => expect(failed).toEqual(['Sin conexión']))
  expect(done).toEqual([{ what: 'saved', dialog: false }])
})

it('@id:companies-356-1 a view saved after another was deleted becomes the current one', async () => {
  const { writes } = await mountSaved({ view: 'mine' })
  await chooseAction('Eliminar vista')
  const dialog = await screen.findByRole('alertdialog')
  fireEvent.click(within(dialog).getByRole('button', { name: 'Eliminar' }))
  await noDialog()
  await focusIsBack()
  sortByRole()

  const { type, confirm } = await openNameDialog('Guardar vista…', 'Guardar vista')
  type('Nueva')
  confirm()

  await waitFor(() => expect(named('Nueva')).not.toBeNull())
  expect(writes.at(-1)).toEqual({ view: 'new-0' })
})
