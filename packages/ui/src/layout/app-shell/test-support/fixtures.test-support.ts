import { act, fireEvent, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { vi } from 'vitest'

export const LABELS = {
  skipToContent: 'Saltar al contenido',
  navigation: 'Principal',
  openNav: 'Abrir menú',
  closeNav: 'Cerrar menú',
  navDialog: 'Menú',
  // Ticket #446: «Plegar menú lateral» goes. `collapse` stays only while the shell still asks for it.
  collapse: 'Plegar menú lateral',
  unpin: 'Soltar menú lateral',
  shortcut: 'Ctrl \\',
  expand: 'Desplegar menú lateral',
  pin: 'Fijar menú lateral',
}

export const ABOUT = 'Sobre worKampo'
export const COMPANY_TOOLTIP = 'Northwind Logistics · Propietario'

// jsdom lays nothing out: a text is "cut" when its box is narrower than its content.
export function layOutText({ cut }: { cut: boolean }) {
  vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(cut ? 400 : 100)
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(200)
}

// The sidebar's company link; the closed side menu holds no other.
export function companyLink(name: RegExp) {
  const [link] = screen.getAllByRole('link', { name })
  if (!link) throw new Error(`no link named ${name}`)
  return link
}

export const rail = () => screen.getByRole('complementary')
// Floating, the rail shows «Fijar» in the company row; folded, it does not.
export const floating = () => screen.queryByRole('button', { name: LABELS.pin }) !== null

// A browser's Tab: the key goes down where the focus is, then the focus moves.
export function tabTo(element: HTMLElement) {
  fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Tab' })
  act(() => element.focus())
}

// Fake timers forward by `ms`, inside `act`.
export const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms))

// A browser's mouse click: the pointer goes down before the focus moves.
export function clickWithMouse(element: HTMLElement) {
  fireEvent.pointerDown(element, { pointerType: 'mouse', button: 0 })
  fireEvent.mouseDown(element)
  act(() => element.focus())
  fireEvent.pointerUp(element, { pointerType: 'mouse', button: 0 })
  fireEvent.mouseUp(element)
  fireEvent.click(element)
}

export const precedes = (a: Node, b: Node) =>
  Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)

// The pages the sections of #446 hold, in the order of the issue (Empresa).
export const COMPANY_PAGES = ['Ajustes', 'Estructura', 'Equipo', 'Roles', 'Historial'] as const

export type Options = Partial<{
  collapsed: boolean
  onCollapsedChange: (collapsed: boolean) => void
  // The shell of ticket #446: Inicio in the top row, the company alone with its tooltip, the ⓘ stand-in,
  // «Soltar menú lateral». Without it, the shell as it was. The implementer drops the flag with the old one.
  planned: boolean
  // With `planned`: the «Empresa» section with these pages, and the one that is the current page.
  section: { pages?: readonly string[]; current?: string }
  // With `planned`: the memory in the browser of this scope drives `collapsed` and the sections.
  memoryScope: string
  // With `planned`: Inicio is not the current page.
  away: boolean
  name: string
  user: ReactNode
  topbar: ReactNode
  search: ReactNode
  notifications: ReactNode
}>
