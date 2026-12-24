import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { initI18n } from '../i18n/i18n'
import { ToastProvider, useToast } from './toast'

beforeAll(async () => {
  await initI18n(['es-ES'])
})
beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

type Action = { label: string; onAction: () => void }

function Trigger({
  tone,
  text,
  action,
}: {
  tone: 'success' | 'error'
  text: string
  action?: Action | undefined
}) {
  const toast = useToast()
  return (
    <button type="button" onClick={() => toast({ tone, text, ...(action && { action }) })}>
      {text}
    </button>
  )
}

function renderToast(tone: 'success' | 'error' = 'success', action?: Action) {
  render(
    <ToastProvider>
      <Trigger tone={tone} text="Hecho" action={action} />
    </ToastProvider>,
  )
  fireEvent.click(screen.getByRole('button', { name: 'Hecho' }))
}

// jsdom keeps a popover closed (hidden) without the popover API, so the roles are asked with hidden.
const HIDDEN = { hidden: true }

describe('the toast of the app', () => {
  it('goes away after 4 s when it is a success', () => {
    renderToast('success')
    expect(screen.getByRole('status', HIDDEN)).toBeTruthy()

    act(() => vi.advanceTimersByTime(4000))

    expect(screen.queryByRole('status', HIDDEN)).toBeNull()
  })

  it('@id:companies-662-7 a success with something to press goes away after 8 s, and stays while held', () => {
    renderToast('success', { label: 'Deshacer', onAction: () => {} })
    const status = screen.getByRole('status', HIDDEN)

    act(() => vi.advanceTimersByTime(7999))
    fireEvent.pointerEnter(status)
    act(() => vi.advanceTimersByTime(60_000))
    expect(screen.getByRole('status', HIDDEN)).toBeTruthy()
    fireEvent.pointerLeave(status)
    act(() => vi.advanceTimersByTime(8000))

    expect(screen.queryByRole('status', HIDDEN)).toBeNull()
  })

  it('goes away after 8 s when it is an error', () => {
    renderToast('error')

    act(() => vi.advanceTimersByTime(7999))
    expect(screen.getByRole('alert', HIDDEN)).toBeTruthy()
    act(() => vi.advanceTimersByTime(1))

    expect(screen.queryByRole('alert', HIDDEN)).toBeNull()
  })

  it('stays while the pointer is on it and Esc closes it', () => {
    renderToast('success')

    fireEvent.pointerEnter(screen.getByRole('status', HIDDEN))
    act(() => vi.advanceTimersByTime(60_000))
    expect(screen.getByRole('status', HIDDEN)).toBeTruthy()
    fireEvent.keyDown(window, { key: 'Escape' })

    expect(screen.queryByRole('status', HIDDEN)).toBeNull()
  })

  it('stays while the focus is on it even after the pointer leaves', () => {
    renderToast('error')
    const alert = screen.getByRole('alert', HIDDEN)

    fireEvent.pointerEnter(alert)
    fireEvent.focus(alert)
    fireEvent.pointerLeave(alert)
    act(() => vi.advanceTimersByTime(60_000))

    expect(screen.getByRole('alert', HIDDEN)).toBeTruthy()
  })

  it('a toast closed while held does not hold the next one', () => {
    renderToast('success')
    fireEvent.pointerEnter(screen.getByRole('status', HIDDEN))
    fireEvent.keyDown(window, { key: 'Escape' })

    fireEvent.click(screen.getByRole('button', { name: 'Hecho' }))
    act(() => vi.advanceTimersByTime(4000))

    expect(screen.queryByRole('status', HIDDEN)).toBeNull()
  })

  it('a new toast replaces the shown one', () => {
    renderToast('success')
    act(() => vi.advanceTimersByTime(3000))
    fireEvent.click(screen.getByRole('button', { name: 'Hecho' }))
    act(() => vi.advanceTimersByTime(3000))

    expect(screen.getAllByRole('status', HIDDEN)).toHaveLength(1)
  })
})

// First wave of #279: the action does not exist yet, so the message goes through a variable (no
// excess-property check); T3 types it. Contract: `toast({ tone, text, action: { label, onAction } })`.
function ActionTrigger({ onAction }: { onAction: () => void }) {
  const toast = useToast()
  const message = {
    tone: 'error' as const,
    text: 'No se pudo cambiar el idioma',
    action: { label: 'Reintentar', onAction },
  }
  return (
    <button type="button" onClick={() => toast(message)}>
      Abrir
    </button>
  )
}

describe('the toast with an action', () => {
  it('@id:companies-279-2 shows the action beside the text and running it closes the toast', () => {
    const onAction = vi.fn()
    render(
      <ToastProvider>
        <ActionTrigger onAction={onAction} />
      </ToastProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Abrir' }))

    const alert = screen.getByRole('alert', HIDDEN)
    expect(alert.textContent).toContain('No se pudo cambiar el idioma')
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar', hidden: true }))

    expect(onAction).toHaveBeenCalledOnce()
    expect(screen.queryByRole('alert', HIDDEN)).toBeNull()
  })

  it('@id:companies-279-2 an error with an action still goes away after 8 s and keeps its close button', () => {
    render(
      <ToastProvider>
        <ActionTrigger onAction={() => {}} />
      </ToastProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Abrir' }))

    expect(screen.getByRole('button', { name: 'Reintentar', hidden: true })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Cerrar aviso', hidden: true })).toBeTruthy()
    act(() => vi.advanceTimersByTime(8000))

    expect(screen.queryByRole('alert', HIDDEN)).toBeNull()
  })
})
