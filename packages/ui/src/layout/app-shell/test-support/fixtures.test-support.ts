import { act, fireEvent, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { vi } from 'vitest'

export const LABELS = {
  skipToContent: 'Saltar al contenido',
  navigation: 'Principal',
  openNav: 'Abrir menú',
  closeNav: 'Cerrar menú',
  navDialog: 'Menú',
  unpin: 'Soltar menú lateral',
  shortcut: 'Ctrl \\',
  expand: 'Desplegar menú lateral',
  pin: 'Fijar menú lateral',
}

export const SWITCHER_LABELS = {
  list: 'Cambiar de empresa',
  search: 'Buscar empresa',
  noMatch: 'Ninguna empresa coincide',
  loadError: 'No se han podido cargar tus empresas',
  retry: 'Reintentar',
}

export const MEMORY_PREFIX = 'workampo:menu:'
export const OLD_SIDEBAR_KEY = 'workampo:sidebar'

export const ABOUT = 'Sobre worKampo'
export const COMPANY_TOOLTIP = 'Northwind Logistics · Propietario'

// jsdom lays nothing out: a text is "cut" when its box is narrower than its content.
export function layOutText({ cut }: { cut: boolean }) {
  vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(cut ? 400 : 100)
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(200)
}

// The sidebar's company button, the switcher's trigger; the closed side menu holds no other.
export function companyLink(name: RegExp) {
  const [button] = screen.getAllByRole('button', { name })
  if (!button) throw new Error(`no button named ${name}`)
  return button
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

// The pages the sections hold, in the order of the issue (Empresa).
export const COMPANY_PAGES = ['Ajustes', 'Estructura', 'Equipo', 'Roles', 'Historial'] as const

export type Options = Partial<{
  collapsed: boolean
  onCollapsedChange: (collapsed: boolean) => void
  // The «Empresa» section with these pages, and the one that is the current page.
  section: { pages?: readonly string[]; current?: string }
  // The memory in the browser of this scope drives `collapsed` and the sections.
  memoryScope: string
  // Inicio is not the current page.
  away: boolean
  name: string
  user: ReactNode
  // The foot's «Recientes»: a `RecentSection`.
  recent: ReactNode
  topbar: ReactNode
  search: ReactNode
  notifications: ReactNode
}>
