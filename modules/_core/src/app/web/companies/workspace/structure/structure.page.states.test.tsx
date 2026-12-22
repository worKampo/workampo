// @vitest-environment-options {"jsdom":{"url":"https://app.test/"}}
import { act, cleanup, configure, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { initI18n } from '../../../_shared/i18n/i18n'
import { renderApp } from '../../../_shared/testing/_shared/render-app'
import { warmAppBeforeAll } from '../../../_shared/testing/_shared/warm-app'
import { structureApi } from './structure.page.test-support'

// Ticket #73: what the Estructura page keeps and shows while a request is pending or has failed.

configure({ asyncUtilTimeout: 5000 })

beforeAll(async () => {
  await initI18n(['es-ES'])
})

warmAppBeforeAll()

afterEach(cleanup)

const open = (api = structureApi()) => renderApp({ path: '/c/northwind/structure', answer: api })
const title = () => screen.findByRole('heading', { level: 1, name: 'Estructura' })

async function moveDialog() {
  await title()
  await userEvent.click(await screen.findByRole('button', { name: 'Acciones de Almacén Norte' }))
  await userEvent.click(await screen.findByRole('menuitem', { name: 'Mover…' }))
  const dialog = await screen.findByRole('dialog', { name: 'Mover Almacén Norte' })
  await userEvent.click(within(dialog).getByRole('button', { name: 'Nuevo lugar' }))
  await userEvent.click(await screen.findByRole('menuitemradio', { name: /Sede Sur/ }))

  return dialog
}

describe('the move dialog', () => {
  it('@id:companies-73-9 leaves «Mover» off until the preview of the chosen place arrives', async () => {
    let answer: (response: Response) => void = () => {}
    const pending = new Promise<Response>((resolve) => {
      answer = resolve
    })
    open(structureApi({ preview: () => pending as unknown as Response }))
    const dialog = await moveDialog()

    const move = within(dialog).getByRole('button', { name: 'Mover' }) as HTMLButtonElement
    expect(move.disabled).toBe(true)
    await act(async () => answer(Response.json({ loses: [], gains: [], previewMark: 'm1' })))
    await waitFor(() => expect(move.disabled).toBe(false))
  })

  it('leaves «Mover» off when the preview fails and offers to retry it', async () => {
    let fails = true
    open(
      structureApi({
        preview: () =>
          fails
            ? Response.json({ error: { code: 'api.unknown' } }, { status: 403 })
            : Response.json({ loses: [], gains: [], previewMark: 'm1' }),
      }),
    )
    const dialog = await moveDialog()

    await within(dialog).findByText(/No se ha podido comprobar quién gana o pierde/)
    const move = within(dialog).getByRole('button', { name: 'Mover' }) as HTMLButtonElement
    expect(move.disabled).toBe(true)
    fails = false
    await userEvent.click(within(dialog).getByRole('button', { name: 'Reintentar' }))
    await waitFor(() => expect(move.disabled).toBe(false))
  })
})

describe('the page when a refresh fails', () => {
  it('keeps the tree and an open drawer, and shows the notice', async () => {
    open(structureApi({ listFails: (nth) => nth > 1 }))
    await title()
    await userEvent.click(await screen.findByRole('button', { name: 'Nueva unidad' }))
    const drawer = await screen.findByRole('dialog', { name: 'Nueva unidad' })
    await userEvent.type(within(drawer).getByRole('textbox', { name: 'Nombre' }), 'Taller')

    await act(async () => {
      window.dispatchEvent(new Event('focus'))
      document.dispatchEvent(new Event('visibilitychange'))
    })

    expect(await screen.findByText('No se ha podido cargar la estructura.')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Sede Norte' })).toBeTruthy()
    expect(
      (
        within(screen.getByRole('dialog', { name: 'Nueva unidad' })).getByRole('textbox', {
          name: 'Nombre',
        }) as HTMLInputElement
      ).value,
    ).toBe('Taller')
  })
})
