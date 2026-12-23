import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Drawer } from '../drawer/drawer'
import { PersonCard } from './person-card'
import { PersonSummary } from './person-card.summary'

// Ticket #596: a person's avatar opens who they are, by hover, press or keyboard.
const LABEL = 'Resumen de Nora Puig'
const LABELS = {
  close: 'Cerrar',
  discard: { title: '¿?', description: '', keep: 'Seguir', confirm: 'Descartar' },
}

const nora = (
  <PersonCard name="Nora Puig" label={LABEL}>
    <PersonSummary
      name="Nora Puig"
      email={{ address: 'nora@example.com', copyLabel: 'Copiar email', onCopy: () => {} }}
    />
  </PersonCard>
)

const trigger = (name = LABEL) => screen.getByRole('button', { name })
const card = (name = LABEL) => screen.queryByRole('dialog', { name })
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

describe('by hover', () => {
  it('opens after a moment, stays over the card and goes with the pointer', async () => {
    render(nora)
    fireEvent.pointerEnter(trigger(), { pointerType: 'mouse' })
    await wait(300)
    expect(card()).toBeNull()
    await wait(60)
    expect(card()).not.toBeNull()

    fireEvent.pointerLeave(trigger(), { pointerType: 'mouse' })
    await wait(100)
    fireEvent.pointerEnter(card() as HTMLElement, { pointerType: 'mouse' })
    await wait(500)
    expect(card()).not.toBeNull()

    fireEvent.pointerLeave(card() as HTMLElement, { pointerType: 'mouse' })
    await wait(160)
    expect(card()).toBeNull()
  })

  it('a pointer that only passes over opens nothing, and it takes no focus', async () => {
    render(nora)
    fireEvent.pointerEnter(trigger(), { pointerType: 'mouse' })
    await wait(200)
    fireEvent.pointerLeave(trigger(), { pointerType: 'mouse' })
    await wait(500)
    expect(card()).toBeNull()

    fireEvent.pointerEnter(trigger(), { pointerType: 'mouse' })
    await wait(400)
    expect(card()).not.toBeNull()
    expect(document.activeElement).toBe(document.body)
  })

  it('Esc closes it and leaves the focus where it was: the card never had it', async () => {
    render(
      <>
        {nora}
        <input aria-label="Buscar" />
      </>,
    )
    const search = screen.getByLabelText('Buscar')
    search.focus()
    fireEvent.pointerEnter(trigger(), { pointerType: 'mouse' })
    await wait(400)
    fireEvent.keyDown(search, { key: 'Escape' })

    expect(card()).toBeNull()
    expect(document.activeElement).toBe(search)
  })

  it('a finger does not hover', async () => {
    render(nora)
    fireEvent.pointerEnter(trigger(), { pointerType: 'touch' })
    await wait(1000)

    expect(card()).toBeNull()
  })
})

describe('by press or keyboard', () => {
  // Enter and Space press the button: the browser fires its click.
  it('opens at once with the focus on the card, stays without the pointer, and a second press closes it', async () => {
    render(nora)
    expect(trigger().getAttribute('aria-expanded')).toBe('false')
    trigger().focus()
    fireEvent.click(trigger())

    expect(document.activeElement).toBe(card())
    expect(trigger().getAttribute('aria-expanded')).toBe('true')
    fireEvent.pointerLeave(trigger(), { pointerType: 'mouse' })
    await wait(1000)
    expect(card()).not.toBeNull()

    fireEvent.click(trigger())
    expect(card()).toBeNull()
  })

  it('a press on one opened by hover pins it', async () => {
    render(nora)
    fireEvent.pointerEnter(trigger(), { pointerType: 'mouse' })
    await wait(400)
    fireEvent.click(trigger())
    fireEvent.pointerLeave(trigger(), { pointerType: 'mouse' })
    await wait(1000)

    expect(card()).not.toBeNull()
  })

  it('Esc closes it and gives the focus back to the avatar', () => {
    render(nora)
    fireEvent.click(trigger())
    screen.getByRole('button', { name: 'Copiar email' }).focus()

    fireEvent.keyDown(document.activeElement as Element, { key: 'Escape' })

    expect(card()).toBeNull()
    expect(document.activeElement).toBe(trigger())
  })

  it('inside a drawer Esc closes only the card', () => {
    const onClose = vi.fn()
    render(
      <Drawer open type="record" title="Unidad movida" onClose={onClose} labels={LABELS}>
        {nora}
      </Drawer>,
    )
    fireEvent.click(trigger())

    // `fireEvent` is false when the key was stopped: the browser then does not cancel the dialog.
    expect(fireEvent.keyDown(document.activeElement as Element, { key: 'Escape' })).toBe(false)

    expect(card()).toBeNull()
    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog', { name: 'Unidad movida' })).toBeDefined()
  })

  it('closes when the focus goes elsewhere, on a press outside, on a scroll and on a resize', () => {
    render(
      <>
        {nora}
        <button type="button">Otro</button>
      </>,
    )
    const other = screen.getByRole('button', { name: 'Otro' })
    const ways = [
      () => other.focus(),
      () => fireEvent.pointerDown(other),
      () => fireEvent.scroll(document),
      () => fireEvent(window, new Event('resize')),
    ]

    for (const way of ways) {
      fireEvent.click(trigger())
      expect(card()).not.toBeNull()
      act(() => void way())
      expect(card()).toBeNull()
    }
  })

  it('shows one at a time', () => {
    render(
      <>
        {nora}
        <PersonCard name="Luis Vega" label="Resumen de Luis Vega">
          <PersonSummary name="Luis Vega" />
        </PersonCard>
      </>,
    )
    fireEvent.click(trigger())
    fireEvent.click(trigger('Resumen de Luis Vega'))

    expect(card()).toBeNull()
    expect(card('Resumen de Luis Vega')).not.toBeNull()
  })

  it('neither the avatar nor the card presses the row it is in', () => {
    const onRow = vi.fn()
    render(
      // biome-ignore lint/a11y: a row that opens with a press, as the table's
      <div onClick={(event) => !(event.target as Element).closest('button') && onRow()}>
        {nora}
      </div>,
    )
    fireEvent.click(trigger())
    fireEvent.click(screen.getByText('nora@example.com'))

    expect(onRow).not.toHaveBeenCalled()
    expect(card()).not.toBeNull()
  })
})
