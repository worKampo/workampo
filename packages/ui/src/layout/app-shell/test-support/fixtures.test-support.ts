import { act, fireEvent, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { vi } from 'vitest'

export const LABELS = {
  skipToContent: 'Saltar al contenido',
  navigation: 'Principal',
  openNav: 'Abrir menú',
  closeNav: 'Cerrar menú',
  navDialog: 'Menú',
  collapse: 'Plegar menú lateral',
  expand: 'Desplegar menú lateral',
  pin: 'Fijar menú lateral',
}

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

export const precedes = (a: Node, b: Node) =>
  Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)

export type Options = Partial<{
  collapsed: boolean
  onCollapsedChange: (collapsed: boolean) => void
  name: string
  user: ReactNode
  topbar: ReactNode
  search: ReactNode
  notifications: ReactNode
}>
