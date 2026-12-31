// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
import { cleanup, configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../../../_shared/i18n/i18n'
import { problem, renderApp } from '../../../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../../../_shared/testing/_shared/warm-app'
import { structureApi } from '../structure.page.test-support'

// Note #586: a move or a deactivation confirmed on a preview that is no longer current is refused; the
// dialog stays open, says so, asks for the preview again and lets the person confirm what it shows now.

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(cleanup)

const STALE_TEXT =
  'La estructura ha cambiado mientras decidías. Revisa lo que cambia ahora y vuelve a confirmar.'
const stale = () => problem({ status: 409, code: 'companies.unit_preview_stale' })

// Each preview answers a new mark, and the first confirmation is refused as stale; the marks sent are kept.
function staleOnce(preview: (mark: string) => Response) {
  const sent: unknown[] = []
  let previews = 0
  return {
    sent,
    preview: () => {
      previews += 1
      return preview(`m${previews}`)
    },
    confirm: (body: unknown) => {
      sent.push(body)
      return sent.length === 1 ? stale() : Response.json({})
    },
  }
}

async function openMenu(name: string, item: string) {
  await screen.findByRole('heading', { level: 1, name: 'Estructura' })
  await userEvent.click(await screen.findByRole('button', { name: `Acciones de ${name}` }))
  await userEvent.click(await screen.findByRole('menuitem', { name: item }))
}

describe('a confirmation on a stale preview', () => {
  it('@id:companies-586-1 keeps the move dialog open, says so and moves with the new preview', async () => {
    const ivan = { name: 'Iván', email: 'ivan@example.com' }
    const api = staleOnce((previewMark) =>
      Response.json({ loses: previewMark === 'm1' ? [ivan] : [], gains: [], previewMark }),
    )
    renderApp({
      path: '/c/northwind/structure',
      answer: structureApi({ preview: api.preview, moved: api.confirm }),
    })
    await openMenu('Almacén Norte', 'Mover…')
    const dialog = await screen.findByRole('dialog', { name: 'Mover Almacén Norte' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Nuevo lugar' }))
    await userEvent.click(await screen.findByRole('menuitemradio', { name: /Sede Sur/ }))
    const move = within(dialog).getByRole('button', { name: 'Mover' }) as HTMLButtonElement
    await waitFor(() => expect(move.disabled).toBe(false))
    expect(within(dialog).getByText('Pierden el acceso: Iván.')).toBeTruthy()

    await userEvent.click(move)

    expect(await within(dialog).findByText(STALE_TEXT)).toBeTruthy()
    await waitFor(() => expect(move.disabled).toBe(false))
    expect(within(dialog).queryByText(/Iván/)).toBeNull()
    await userEvent.click(move)
    await waitFor(() => expect(screen.queryByRole('dialog', { name: /Mover/ })).toBeNull())
    expect(api.sent).toEqual([
      { parentId: 'sur', previewMark: 'm1' },
      { parentId: 'sur', previewMark: 'm2' },
    ])
  })

  it('@id:companies-586-2 keeps the deactivate dialog open, says so and deactivates with the new counts', async () => {
    const api = staleOnce((previewMark) =>
      Response.json({ units: previewMark === 'm1' ? 3 : 4, people: 0, previewMark }),
    )
    renderApp({
      path: '/c/northwind/structure',
      answer: structureApi({ deactivation: api.preview, deactivated: api.confirm }),
    })
    await openMenu('Sede Norte', 'Desactivar…')
    const dialog = await screen.findByRole('alertdialog', { name: '¿Desactivar Sede Norte?' })
    const submit = within(dialog).getByRole('button', { name: 'Desactivar' }) as HTMLButtonElement
    await waitFor(() => expect(submit.disabled).toBe(false))
    expect(dialog.textContent).toContain('Sede Norte y las 2 unidades que tiene dentro')

    await userEvent.click(submit)

    expect(await within(dialog).findByText(STALE_TEXT)).toBeTruthy()
    await waitFor(() => expect(submit.disabled).toBe(false))
    expect(dialog.textContent).toContain('Sede Norte y las 3 unidades que tiene dentro')
    await userEvent.click(submit)
    expect(await screen.findByText('Sede Norte desactivada')).toBeTruthy()
    expect(api.sent).toEqual([{ previewMark: 'm1' }, { previewMark: 'm2' }])
  })

  it('@id:companies-586-2 keeps «Desactivar» off while asking for the counts again fails', async () => {
    const api = staleOnce((previewMark) =>
      previewMark === 'm2'
        ? problem({ status: 403, code: 'api.unknown' })
        : Response.json({ units: 2, people: 0, previewMark }),
    )
    renderApp({
      path: '/c/northwind/structure',
      answer: structureApi({ deactivation: api.preview, deactivated: api.confirm }),
    })
    await openMenu('Sede Norte', 'Desactivar…')
    const dialog = await screen.findByRole('alertdialog', { name: '¿Desactivar Sede Norte?' })
    const submit = within(dialog).getByRole('button', { name: 'Desactivar' }) as HTMLButtonElement
    await waitFor(() => expect(submit.disabled).toBe(false))

    await userEvent.click(submit)

    const retry = await within(dialog).findByRole('button', { name: 'Reintentar' })
    expect(submit.disabled).toBe(true)
    await userEvent.click(retry)
    await waitFor(() => expect(submit.disabled).toBe(false))
    await userEvent.click(submit)
    expect(await screen.findByText('Sede Norte desactivada')).toBeTruthy()
    expect(api.sent).toEqual([{ previewMark: 'm1' }, { previewMark: 'm3' }])
  })
})
