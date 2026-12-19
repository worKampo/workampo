import { fireEvent, render, screen } from '@testing-library/react'
import type { ComponentProps } from 'react'
import { expect, it, vi } from 'vitest'
import { Checkbox } from './checkbox'

// A native checkbox named by `aria-label`; `checked` is a boolean or `'indeterminate'` (`aria-checked="mixed"`); `onCheckedChange` takes the next boolean.
function renderCheckbox(props: Partial<ComponentProps<typeof Checkbox>> = {}) {
  const onCheckedChange = vi.fn()
  render(
    <Checkbox
      aria-label="Seleccionar Ana"
      checked={false}
      onCheckedChange={onCheckedChange}
      {...props}
    />,
  )

  return {
    onCheckedChange,
    box: screen.getByRole('checkbox', { name: 'Seleccionar Ana' }) as HTMLInputElement,
  }
}

it('#395 is a checkbox with an accessible name, unchecked by default', () => {
  const { box } = renderCheckbox()

  expect(box.checked).toBe(false)
  expect(box.indeterminate).toBe(false)
})

it('#395 reflects checked', () => {
  const { box } = renderCheckbox({ checked: true })

  expect(box.checked).toBe(true)
})

it('#395 indeterminate is mixed for assistive technology and is not checked', () => {
  const { box } = renderCheckbox({ checked: 'indeterminate' })

  expect(box.indeterminate).toBe(true)
  expect(box.checked).toBe(false)
  expect(box.getAttribute('aria-checked')).toBe('mixed')
})

it('#395 a click reports the next value', () => {
  const { box, onCheckedChange } = renderCheckbox()

  fireEvent.click(box)

  expect(onCheckedChange).toHaveBeenCalledExactlyOnceWith(true)
})

it('#395 a click on a checked one reports false', () => {
  const { box, onCheckedChange } = renderCheckbox({ checked: true })

  fireEvent.click(box)

  expect(onCheckedChange).toHaveBeenCalledExactlyOnceWith(false)
})

it('#395 a click on an indeterminate one chooses it (reports true)', () => {
  const { box, onCheckedChange } = renderCheckbox({ checked: 'indeterminate' })

  fireEvent.click(box)

  expect(onCheckedChange).toHaveBeenCalledExactlyOnceWith(true)
})

it('#395 a disabled one does not report and says so', () => {
  const { box, onCheckedChange } = renderCheckbox({ disabled: true })

  fireEvent.click(box)

  expect(box.disabled).toBe(true)
  expect(onCheckedChange).not.toHaveBeenCalled()
})

it('#395 the touch area is 44 px (ticket 209)', () => {
  const { box } = renderCheckbox()

  const classes = `${box.className} ${box.parentElement?.className ?? ''}`
  expect(classes).toMatch(/pointer-coarse:(size|min-h|h)-11/)
})

it('#395 a React 19 callback ref gets the input and its cleanup runs on unmount, not a call with null', () => {
  const cleanup = vi.fn()
  const ref = vi.fn((_element: HTMLInputElement | null) => cleanup)
  const view = render(
    <Checkbox aria-label="Ana" checked={false} onCheckedChange={() => {}} ref={ref} />,
  )
  const box = screen.getByRole('checkbox', { name: 'Ana' })

  view.unmount()

  expect(ref).toHaveBeenCalledExactlyOnceWith(box)
  expect(cleanup).toHaveBeenCalledOnce()
})

it('#395 a callback ref without cleanup and an object ref are still set and cleared', () => {
  const callback = vi.fn()
  const object = { current: null as HTMLInputElement | null }
  const first = render(
    <Checkbox aria-label="Ana" checked={false} onCheckedChange={() => {}} ref={callback} />,
  )
  const second = render(
    <Checkbox aria-label="Bea" checked={false} onCheckedChange={() => {}} ref={object} />,
  )
  expect(object.current).toBe(screen.getByRole('checkbox', { name: 'Bea' }))

  first.unmount()
  second.unmount()

  expect(callback.mock.calls.map(([element]) => element)).toEqual([
    expect.any(HTMLInputElement),
    null,
  ])
  expect(object.current).toBeNull()
})
