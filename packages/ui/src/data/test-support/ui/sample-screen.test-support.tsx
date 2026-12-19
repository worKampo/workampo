import { act, fireEvent, screen } from '@testing-library/react'
import { vi } from 'vitest'

// jsdom has no `matchMedia`, and `useWide()` is then true. A touch device has none of `(min-width: 1024px)`.
export function stubScreen(kind: 'touch' | 'desktop') {
  const matches = kind === 'desktop'
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: query.includes('min-width') ? matches : false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    })),
  )
  window.matchMedia = globalThis.matchMedia
}

export function unstubScreen() {
  vi.unstubAllGlobals()
  Reflect.deleteProperty(window, 'matchMedia')
}

// A tooltip loads on its first focus, and under the whole `pnpm check` its chunk can pass the default second.
export async function tooltipOf(trigger: HTMLElement) {
  act(() => trigger.focus())

  return (await screen.findByRole('tooltip', {}, { timeout: 5000 })).textContent
}

export function openMenu(name: string) {
  fireEvent.keyDown(screen.getByRole('button', { name }), { key: 'Enter' })

  return screen.findByRole('menu')
}

export const names = (rows: HTMLElement[]) => rows.map((row) => row.textContent ?? '')

export const rowOf = (name: string) => screen.getByRole('row', { name: new RegExp(name) })

export const bodyRows = () => screen.getAllByRole('row').slice(1)
