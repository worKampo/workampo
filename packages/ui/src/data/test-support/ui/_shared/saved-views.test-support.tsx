import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { useState } from 'react'
import { expect, vi } from 'vitest'
import type { ListView } from '../../../config/_shared/list-config'
import { DataList } from '../../../data-list/data-list'
import { listStateFromSearch, listStateToSearch } from '../../../state/list-url/list-url'
import { LABELS } from '../../_shared/labels.test-support'
import { type Snapshot, savedView } from '../../_shared/saved-views.test-support'
import { page } from './sample.test-support'
import { openViews, VIEWS, viewsConfig } from './sample-views.test-support'

// «Miembros» with the views a person saved (#356), in a page that keeps them as a screen does: it saves, changes and
// deletes them, and gives the table the new list. The types are the contract of `savedViews`, a prop of `DataList`.
type SaveResult = { ok: true; id: string } | { ok: false; error: string }
type Done = 'saved' | 'renamed' | 'deleted'
type Saved = { id: string; name: string; state: Snapshot }

type SavedViewActions = {
  full: boolean
  save: (view: { name: string; state: Snapshot }) => Promise<SaveResult>
  update: (view: { id: string; name?: string; state?: Snapshot }) => Promise<SaveResult>
  remove: (id: string) => Promise<SaveResult>
  onDone: (what: Done) => void
  onFailed: (error: string) => void
}

export const snapshot = (over: Partial<Snapshot> = {}): Snapshot => ({
  f: {},
  q: '',
  sort: 'name',
  hidden: ['email'],
  pageSize: 50,
  ...over,
})

// «Mis bajas»: whoever is off, the newest first.
export const MINE: Saved = {
  id: 'mine',
  name: 'Mis bajas',
  state: snapshot({ f: { active: ['no'] }, sort: '-joined' }),
}

type Options = {
  saved?: Saved[]
  predefined?: ListView[]
  full?: boolean
  // What the server answers instead of saving: a text of an error.
  error?: string
  config?: Parameters<typeof viewsConfig>[0]
  // A screen with no saved views gives the table none.
  without?: boolean
}

const ACTIONS = ['save', 'columns', 'sort', 'reset'] as const

export async function mountSaved(
  search: Record<string, unknown> = {},
  {
    saved = [MINE],
    predefined = VIEWS,
    full = false,
    error,
    config: over,
    without = false,
  }: Options = {},
) {
  const writes: Record<string, string>[] = []
  // What was told once done, and whether a dialog was still there.
  const done: { what: Done; dialog: boolean }[] = []
  const failed: string[] = []
  let views = saved
  let redraw = () => {}

  const configNow = () =>
    viewsConfig({
      menu: [...ACTIONS],
      views: [
        ...predefined,
        ...views.map(({ id, name, state }) => savedView({ id, label: name, saved: state })),
      ],
      ...over,
    })
  const answer = async (id: string, change: () => void): Promise<SaveResult> => {
    await Promise.resolve()
    if (error !== undefined) return { ok: false, error }
    change()
    redraw()

    return { ok: true, id }
  }
  const save = vi.fn<SavedViewActions['save']>(async ({ name, state }) => {
    const id = `new-${views.length}`

    return answer(id, () => {
      views = [...views, { id, name, state }]
    })
  })
  const update = vi.fn<SavedViewActions['update']>(async ({ id, ...change }) =>
    answer(id, () => {
      views = views.map((view) => (view.id === id ? { ...view, ...change } : view))
    }),
  )
  const remove = vi.fn<SavedViewActions['remove']>(async (id) =>
    answer(id, () => {
      views = views.filter((view) => view.id !== id)
    }),
  )
  const savedViews: SavedViewActions = {
    full,
    save,
    update,
    remove,
    onDone: (what) => done.push({ what, dialog: anyDialog() !== null }),
    onFailed: (text) => failed.push(text),
  }
  const extra = without ? {} : { savedViews }

  function Screen() {
    const [params, setParams] = useState(search)
    const [, setTurn] = useState(0)
    redraw = () => setTurn((turn) => turn + 1)
    const config = configNow()

    return (
      <DataList
        config={config}
        data={page({ total: 120 })}
        labels={LABELS}
        state={listStateFromSearch(config, params)}
        onStateChange={(next) => {
          // The views as they are now: one just saved is already among them.
          const written = listStateToSearch(configNow(), next)
          writes.push(written)
          setParams(written)
        }}
        {...extra}
      />
    )
  }
  const view = render(<Screen />)

  return { ...view, writes, done, failed, save, update, remove }
}

const anyDialog = () =>
  document.querySelector('[role="dialog"], [role="alertdialog"], dialog[open]')

export const noDialog = () => waitFor(() => expect(anyDialog()).toBeNull())

const viewsButton = () => screen.getByRole('button', { name: /^Vistas?(:|$)/ })

// The menu may have closed a moment before: its focus and the dialog's come back to the views button.
export const focusIsBack = () =>
  waitFor(() => expect(document.activeElement).toBe(viewsButton()), { timeout: 3000 })

export const sortByRole = () =>
  fireEvent.click(within(screen.getByRole('columnheader', { name: 'Rol' })).getByRole('button'))

export const itemOf = (menu: HTMLElement, name: string) =>
  within(menu).getByRole('menuitem', { name })

export const isOff = (item: HTMLElement) => item.getAttribute('aria-disabled') === 'true'

export async function chooseAction(name: string) {
  fireEvent.click(itemOf(await openViews(), name))
}

// Opens the name dialog from the menu: its field and what a person does in it.
export async function openNameDialog(action: string, title: string) {
  await chooseAction(action)
  const dialog = await screen.findByRole('dialog', { name: title })
  const field = within(dialog).getByRole<HTMLInputElement>('textbox', {
    name: 'Nombre de la vista',
  })

  return {
    dialog,
    field,
    type: (value: string) => fireEvent.change(field, { target: { value } }),
    confirm: () => fireEvent.click(within(dialog).getByRole('button', { name: 'Guardar' })),
    cancel: () => fireEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' })),
    says: (text: string) => within(dialog).queryAllByText(text).length > 0,
  }
}

// Enter as a browser does it: the key and, unless something took it, the form it sends.
export function pressEnter(field: HTMLInputElement) {
  if (fireEvent.keyDown(field, { key: 'Enter' }) && field.form) fireEvent.submit(field.form)
}

// Esc as a browser does it: the key and, on a native dialog, its `cancel`.
export function pressEscape(dialog: HTMLElement) {
  const target = dialog.contains(document.activeElement) ? document.activeElement : dialog
  const passed = fireEvent.keyDown(target ?? dialog, { key: 'Escape' })
  if (passed && dialog.isConnected) fireEvent(dialog, new Event('cancel', { cancelable: true }))
}
