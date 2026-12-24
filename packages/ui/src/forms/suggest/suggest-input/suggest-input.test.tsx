import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SuggestInput } from './suggest-input'

afterEach(cleanup)

function setup(props: Partial<Parameters<typeof SuggestInput>[0]> = {}) {
  const handlers = { onChange: vi.fn(), onPick: vi.fn(), onKeyDown: vi.fn() }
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
  act(() => input.focus())

  return { input, ...handlers }
}

describe('SuggestInput keys', () => {
  it('ignores keys while an IME composition is active', () => {
    const { input, onPick, onKeyDown } = setup()

    fireEvent.keyDown(input, { key: 'ArrowDown' })
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true })

    expect(onPick).not.toHaveBeenCalled()
    expect(onKeyDown).not.toHaveBeenCalled()
  })

  it('a press on the list itself, as on its scrollbar, keeps the focus in the field', () => {
    setup()

    expect(fireEvent.mouseDown(screen.getByRole('listbox'))).toBe(false)
  })

  it('lists every suggestion until the person types', () => {
    setup({ value: 'Sede' })

    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Almacén',
      'Sede',
    ])
  })

  it('an option shows its icon, and one with none keeps its room', () => {
    const { onPick } = setup({
      value: '',
      suggestions: [{ label: 'Sede', icon: <svg data-testid="site" /> }, 'Departamento'],
    })
    const [site, own] = screen.getAllByRole('option')

    expect(site?.contains(screen.getByTestId('site'))).toBe(true)
    expect(own?.querySelector('svg')).toBeNull()
    expect(own?.childElementCount).toBe(site?.childElementCount)
    if (site) fireEvent.click(site)
    expect(onPick).toHaveBeenCalledExactlyOnceWith('Sede')
  })

  it('with no icon in the list, an option is only its text', () => {
    setup({ value: '' })

    for (const option of screen.getAllByRole('option')) expect(option.childElementCount).toBe(0)
  })

  it('Esc closes the list first, and only then reaches the field', () => {
    const { input, onKeyDown } = setup()

    fireEvent.keyDown(input, { key: 'Escape' })
    expect(onKeyDown).not.toHaveBeenCalled()

    fireEvent.keyDown(input, { key: 'Escape' })
    expect(onKeyDown).toHaveBeenCalledTimes(1)
  })
})
