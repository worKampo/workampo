import { fireEvent, render, screen } from '@testing-library/react'
import type { ComponentType } from 'react'
import { expect, it, vi } from 'vitest'

// First wave of #395: `forms/checkbox.tsx` does not exist yet. Contract: `Checkbox` is a native checkbox (an `input`),
// named by `aria-label` or a label, `checked` is a boolean or `'indeterminate'` (the select-all of a table, with
// `aria-checked="mixed"`), and `onCheckedChange` takes the next boolean.
type CheckboxProps = {
  checked: boolean | 'indeterminate'
  onCheckedChange: (checked: boolean) => void
  disabled?: boolean
  'aria-label'?: string
}
const CHECKBOX = './checkbox'
const load = async () =>
  (await import(/* @vite-ignore */ CHECKBOX)).Checkbox as ComponentType<CheckboxProps>

async function renderCheckbox(props: Partial<CheckboxProps> = {}) {
  const Checkbox = await load()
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

it.fails('#395 is a checkbox with an accessible name, unchecked by default', async () => {
  const { box } = await renderCheckbox()

  expect(box.checked).toBe(false)
  expect(box.indeterminate).toBe(false)
})

it.fails('#395 reflects checked', async () => {
  const { box } = await renderCheckbox({ checked: true })

  expect(box.checked).toBe(true)
})

it.fails('#395 indeterminate is mixed for assistive technology and is not checked', async () => {
  const { box } = await renderCheckbox({ checked: 'indeterminate' })

  expect(box.indeterminate).toBe(true)
  expect(box.checked).toBe(false)
  expect(box.getAttribute('aria-checked')).toBe('mixed')
})

it.fails('#395 a click reports the next value', async () => {
  const { box, onCheckedChange } = await renderCheckbox()

  fireEvent.click(box)

  expect(onCheckedChange).toHaveBeenCalledExactlyOnceWith(true)
})

it.fails('#395 a click on a checked one reports false', async () => {
  const { box, onCheckedChange } = await renderCheckbox({ checked: true })

  fireEvent.click(box)

  expect(onCheckedChange).toHaveBeenCalledExactlyOnceWith(false)
})

it.fails('#395 a click on an indeterminate one chooses it (reports true)', async () => {
  const { box, onCheckedChange } = await renderCheckbox({ checked: 'indeterminate' })

  fireEvent.click(box)

  expect(onCheckedChange).toHaveBeenCalledExactlyOnceWith(true)
})

it.fails('#395 a disabled one does not report and says so', async () => {
  const { box, onCheckedChange } = await renderCheckbox({ disabled: true })

  fireEvent.click(box)

  expect(box.disabled).toBe(true)
  expect(onCheckedChange).not.toHaveBeenCalled()
})

it.fails('#395 the touch area is 44 px (ticket 209)', async () => {
  const { box } = await renderCheckbox()

  const classes = `${box.className} ${box.parentElement?.className ?? ''}`
  expect(classes).toMatch(/pointer-coarse:(size|min-h|h)-11/)
})
