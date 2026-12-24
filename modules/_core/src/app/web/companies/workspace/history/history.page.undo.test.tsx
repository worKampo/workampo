// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
import { cleanup, configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../../_shared/i18n/i18n'
import { problem, renderApp } from '../../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../../_shared/testing/_shared/warm-app'
import { entry, person, recordOf, recordsApi } from './history.page.test-support'

// Ticket #662: «Deshacer» in the record of a change.

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(cleanup)

const RENAME = entry(1, {
  actor: { type: 'person', ...person('Marc Puig') },
  changes: [{ field: 'name', type: 'text', before: 'Oficina Centro', after: 'Oficina Norte' }],
})

// The record of `RENAME`, open; `answers` are those of each undo in turn, and the record can be undone until one is 200
// or 409; `reread` answers the record from then on.
function openRecord(
  answers: (() => Response | Promise<Response>)[],
  { canUndo = true, reread }: { canUndo?: boolean; reread?: () => Response } = {},
) {
  const undone: string[] = []
  let isLast = canUndo
  const records = {
    e1: () => (!isLast && reread?.()) || Response.json(recordOf(RENAME, { canUndo: isLast })),
  }
  const api = recordsApi({ items: [RENAME], records })
  renderApp({
    path: '/c/northwind/history?entry=e1',
    answer: async (request) => {
      if (request.method !== 'POST') return api(request)
      undone.push(new URL(request.url).pathname)
      const response = await (answers.shift() ?? (() => Response.error()))()
      if (response.status === 200 || response.status === 409) isLast = false

      return response
    },
  })

  return undone
}
const HIDDEN = { hidden: true }
const undoButton = async () =>
  within(await screen.findByRole('dialog')).findByRole('button', { name: 'Deshacer' })
const noUndoButton = () =>
  waitFor(() => expect(screen.queryByRole('button', { name: 'Deshacer', ...HIDDEN })).toBeNull())
const done = () => Response.json({ id: 'e2' })
const refused = (code: string, status = 409) => problem({ status, code })

describe('undoing a change from its record', () => {
  it('@id:companies-662-2 acts at once, says so, and the button goes with the focus to the title', async () => {
    const undone = openRecord([done])

    await userEvent.click(await undoButton())

    const toast = (await screen.findByText('Cambio deshecho')).closest('[role=status]')
    expect(within(toast as HTMLElement).queryByRole('button', { name: 'Deshacer' })).toBeNull()
    expect(undone).toEqual(['/api/t/northwind/history/e1/undo'])
    await noUndoButton()
    expect(document.activeElement).toBe(
      within(screen.getByRole('dialog')).getByRole('heading', { level: 2 }),
    )
  })

  it('stays without the button when it was undone but the record could not be read again', async () => {
    const undone = openRecord([done], { reread: () => refused('api.invalid_request', 400) })

    await userEvent.click(await undoButton())

    await screen.findByText('Cambio deshecho')
    await screen.findByRole('button', { name: 'Reintentar', ...HIDDEN })
    await noUndoButton()
    expect(undone).toHaveLength(1)
  })

  it('@id:companies-662-3 has no button where the server says it cannot be undone', async () => {
    openRecord([], { canUndo: false })

    await within(await screen.findByRole('dialog')).findByRole('heading', { name: 'Qué cambió' })

    await noUndoButton()
  })

  it('@id:companies-662-4 one changed later says so, with no second try, and the button goes', async () => {
    openRecord([() => refused('companies.change_superseded')])

    await userEvent.click(await undoButton())

    const text = await screen.findByText('No se ha deshecho: ha cambiado después.')
    const alert = text.closest('[role=alert]') as HTMLElement
    expect(within(alert).queryByRole('button', { name: 'Reintentar' })).toBeNull()
    await noUndoButton()
  })

  it('one that fails brings the button back, and «Reintentar» undoes it', async () => {
    const undone = openRecord([() => refused('api.unknown', 500), done])

    await userEvent.click(await undoButton())

    await screen.findByText('No se ha podido deshacer. Vuelve a intentarlo.')
    expect(await undoButton()).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar', ...HIDDEN }))
    await screen.findByText('Cambio deshecho')
    expect(undone).toHaveLength(2)
    await noUndoButton()
  })

  it('a name someone else took meanwhile says it with the text of the edit', async () => {
    openRecord([() => refused('companies.unit_name_taken')])

    await userEvent.click(await undoButton())

    const alert = (await screen.findByRole('alert', HIDDEN)) as HTMLElement
    expect(alert.textContent).toContain('nombre')
    expect(within(alert).queryByRole('button', { name: 'Reintentar', ...HIDDEN })).toBeNull()
  })
})

describe('the entry an undo leaves', () => {
  it('@id:companies-662-2 says what it undid in the list and leads to it from its record', async () => {
    const undo = entry(0, {
      changes: [{ field: 'name', type: 'text', before: 'Oficina Norte', after: 'Oficina Centro' }],
      undoes: { id: 'e1', actor: person('Marc Puig') },
    })
    const { router } = renderApp({
      path: '/c/northwind/history?entry=e0',
      answer: recordsApi({ items: [undo, RENAME] }),
    })
    const drawer = await screen.findByRole('dialog', { name: 'Deshizo el cambio de nombre' })
    const table = screen.getByRole('table', HIDDEN)
    expect(within(table).getAllByText('Deshizo el cambio de nombre')).toHaveLength(1)

    await userEvent.click(
      await within(drawer).findByRole('link', { name: 'Ver el cambio que deshizo' }),
    )

    await screen.findByRole('dialog', { name: 'Renombró la unidad' })
    expect(router.state.location.search).toMatchObject({ entry: 'e1' })
  })
})
