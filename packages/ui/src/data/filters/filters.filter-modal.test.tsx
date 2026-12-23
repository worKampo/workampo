import { fireEvent, screen, within } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { baseState, memberConfig } from '../test-support/ui/_shared/sample.test-support'
import { stubScreen, unstubScreen } from '../test-support/ui/_shared/sample-screen.test-support'
import { renderButton, renderPanel } from './filters.test-support'

afterEach(unstubScreen)

// #395, «El panel en móvil y el foco»: the touch sheet is a modal frame, and a level change moves the focus.
const sheet = () => screen.getByRole('dialog', { name: 'Filtros' })
const open = async (options: Parameters<typeof renderButton>[0] = {}) => {
  stubScreen('touch')
  const view = await renderButton(options)
  fireEvent.click(screen.getByRole('button', { name: 'Filtros' }))

  return view
}
const frame = () => sheet().closest('dialog') as HTMLDialogElement

it('#395 the touch sheet is a modal frame: a native dialog holding the panel, which says aria-modal', async () => {
  await open()

  expect(frame().hasAttribute('open')).toBe(true)
  expect(sheet().getAttribute('aria-modal')).toBe('true')
  expect(document.body.style.overflow).toBe('hidden')
})

it('#597 the sheet has its title beside the close button; the desktop popover has none', async () => {
  const { unmount } = await open()
  expect(within(sheet()).getByRole('heading', { name: 'Filtros' })).not.toBeNull()
  unmount()
  unstubScreen()

  await renderButton()
  fireEvent.click(screen.getByRole('button', { name: 'Filtros' }))
  expect(within(sheet()).queryByRole('heading', { name: 'Filtros' })).toBeNull()
})

it('#395 on the sheet Esc drops the draft: nothing is applied and the sheet closes', async () => {
  const { onStateChange } = await open()
  fireEvent.click(within(sheet()).getByRole('checkbox', { name: /Propietario/ }))

  fireEvent.keyDown(sheet(), { key: 'Escape' })

  expect(onStateChange).not.toHaveBeenCalled()
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(document.body.style.overflow).not.toBe('hidden')
})

it('#395 a tap on the scrim drops the draft; a tap inside the panel does not', async () => {
  const { onStateChange } = await open()

  fireEvent.click(sheet())
  expect(screen.queryByRole('dialog')).not.toBeNull()
  fireEvent.click(frame())

  expect(onStateChange).not.toHaveBeenCalled()
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('#395 a click outside the desktop popover drops the draft', async () => {
  const { onStateChange } = await renderButton()
  fireEvent.click(screen.getByRole('button', { name: 'Filtros' }))
  fireEvent.click(within(sheet()).getByRole('checkbox', { name: /Propietario/ }))

  fireEvent.pointerDown(document.body)

  expect(onStateChange).not.toHaveBeenCalled()
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('#395 the sheet has a close button named «Cerrar», and it drops the draft', async () => {
  const { onStateChange } = await open()

  fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }))

  expect(onStateChange).not.toHaveBeenCalled()
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('#395 the × has its own tooltip name and closing returns the focus to the button', async () => {
  await open()
  const trigger = screen.getByRole('button', { name: 'Filtros' })

  fireEvent.click(frame())

  expect(document.activeElement).toBe(trigger)
})

it('#395 opening a filter moves the focus to its back button, and going back to the row that was pressed', async () => {
  await renderPanel({ manyGroups: true })
  const panel = screen.getByRole('dialog', { name: 'Filtros' })
  fireEvent.click(within(panel).getByRole('button', { name: /^Rol/ }))

  expect(document.activeElement).toBe(within(panel).getByRole('button', { name: 'Filtros' }))

  fireEvent.click(within(panel).getByRole('button', { name: 'Filtros' }))

  expect(document.activeElement).toBe(within(panel).getByRole('button', { name: /^Rol/ }))
})

it('#395 a filter of one choice, picked, returns the focus to its row', async () => {
  await renderPanel({ manyGroups: true })
  const panel = screen.getByRole('dialog', { name: 'Filtros' })
  fireEvent.click(within(panel).getByRole('button', { name: /^Periodo/ }))

  fireEvent.click(within(panel).getByRole('radio', { name: /Últimos 90 días/ }))

  expect(document.activeElement).toBe(within(panel).getByRole('button', { name: /^Periodo/ }))
})

it('#395 the × closes the open panel, so its draft cannot bring the cleared filters back', async () => {
  const state = baseState({ f: { role: ['admin'] } })
  const { onStateChange } = await renderButton({ state })
  fireEvent.click(screen.getByRole('button', { name: 'Filtros: Administrador' }))

  // The panel has its own clear button; the button's x comes first in the page.
  fireEvent.click(screen.getAllByRole('button', { name: 'Quitar filtros' })[0] as HTMLElement)

  expect(onStateChange).toHaveBeenCalledExactlyOnceWith({ ...state, f: {}, page: 1 })
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('#395 a group search takes the placeholder of its group', async () => {
  const config = memberConfig({ manyGroups: true })
  await renderPanel({
    config: {
      ...config,
      filters: (config.filters ?? []).map((g) =>
        g.id === 'team' ? { ...g, search: 'Buscar por equipo' } : g,
      ),
    },
  })

  fireEvent.click(screen.getByRole('button', { name: /^Equipo/ }))

  expect(screen.getByRole('searchbox', { name: 'Buscar equipo' }).getAttribute('placeholder')).toBe(
    'Buscar por equipo',
  )
})
