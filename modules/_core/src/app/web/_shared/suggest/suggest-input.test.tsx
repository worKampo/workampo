import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SuggestInput } from './suggest-input'

afterEach(cleanup)

function setup(props: Partial<Parameters<typeof SuggestInput>[0]> = {}) {
  const handlers = { onChange: vi.fn(), onPick: vi.fn(), onCommit: vi.fn() }
  render(
    <SuggestInput
      control={{ id: 'kind' }}
      value="Al"
      suggestions={['Almacén', 'Sede']}
      {...handlers}
      {...props}
    />,
  )
  const input = screen.getByRole('combobox')
  input.focus()

  return { input, ...handlers }
}

describe('SuggestInput keys', () => {
  it('ignores keys while an IME composition is active', () => {
    const { input, onPick, onCommit } = setup()

    fireEvent.keyDown(input, { key: 'ArrowDown' })
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true })

    expect(onPick).not.toHaveBeenCalled()
    expect(onCommit).not.toHaveBeenCalled()
  })

  it('Esc with the list closed reaches onCancel and does not reach the dialog around', () => {
    const onCancel = vi.fn()
    const { input } = setup({ onCancel, suggestions: [] })
    const dialogSaw = vi.fn()
    document.body.addEventListener('keydown', dialogSaw)

    const notStopped = fireEvent.keyDown(input, { key: 'Escape' })
    document.body.removeEventListener('keydown', dialogSaw)

    expect(onCancel).toHaveBeenCalledTimes(1)
    expect(notStopped).toBe(false)
    expect(dialogSaw).not.toHaveBeenCalled()
  })

  it('Esc without onCancel is left to the dialog', () => {
    const { input } = setup({ suggestions: [] })

    expect(fireEvent.keyDown(input, { key: 'Escape' })).toBe(true)
  })
})
