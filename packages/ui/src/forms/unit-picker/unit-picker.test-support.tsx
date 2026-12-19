import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { useState } from 'react'
import { renderToString } from 'react-dom/server'
import { expect, onTestFinished, vi } from 'vitest'
import { Avatar } from '../../content/avatar'
import {
  UnitPicker,
  type UnitPickerLabels,
  type UnitPickerOption,
  type UnitPickerProps,
} from './unit-picker'

export const LABELS: UnitPickerLabels = {
  search: 'Buscar unidad',
  noMatch: 'Ninguna unidad se llama así.',
  fold: (name) => `Plegar ${name}`,
  unfold: (name) => `Desplegar ${name}`,
}

const ROOT = 'Northwind Logistics'
const NAMES = [ROOT, 'Norte', 'Almacén Bilbao', 'Muelle 2', 'Sur', 'Sevilla']

// In tree order, as the caller sends them.
export const TREE: UnitPickerOption[] = [
  { id: 'root', name: ROOT, depth: 0, path: ROOT, note: 'Toda la empresa' },
  { id: 'norte', name: 'Norte', depth: 1, path: `${ROOT} › Norte` },
  { id: 'bilbao', name: 'Almacén Bilbao', depth: 2, path: `${ROOT} › Norte › Almacén Bilbao` },
  { id: 'muelle', name: 'Muelle 2', depth: 3, path: `${ROOT} › Norte › Almacén Bilbao › Muelle 2` },
  { id: 'sur', name: 'Sur', depth: 1, path: `${ROOT} › Sur` },
  { id: 'sevilla', name: 'Sevilla', depth: 2, path: `${ROOT} › Sur › Sevilla` },
]

export const ROOT_ONLY: UnitPickerOption[] = [TREE[0] as UnitPickerOption]

export const UNICODE_TREE: UnitPickerOption[] = [
  { id: 'r', name: 'Compañía Ñandú', depth: 0, path: 'Compañía Ñandú' },
  { id: 'a', name: 'Año Nuevo', depth: 1, path: 'Compañía Ñandú › Año Nuevo' },
  { id: 'b', name: 'Peñíscola', depth: 2, path: 'Compañía Ñandú › Año Nuevo › Peñíscola' },
]

// The scope option of a module's header: not a place, with the farm's avatar.
export const GENERIC: UnitPickerOption = {
  id: 'all',
  name: 'Toda la finca',
  depth: 0,
  avatarName: 'Finca El Robledal',
  generic: true,
}

export function renderPicker(
  props: Partial<Omit<UnitPickerProps, 'value' | 'onChange'>> & { value?: string | undefined } = {},
) {
  const onChange = vi.fn<(id: string) => void>()
  const { value: initial, ...rest } = props
  function Harness() {
    const [value, setValue] = useState(initial)
    return (
      <UnitPicker
        options={TREE}
        labels={LABELS}
        {...rest}
        value={value}
        onChange={(id) => {
          onChange(id)
          setValue(id)
        }}
      />
    )
  }
  return { onChange, Picker: Harness, ...render(<Harness />) }
}

export function pickerButton() {
  const button = document.querySelector<HTMLButtonElement>('button[aria-haspopup="menu"]')
  if (!button) throw new Error('no picker button')
  return button
}

export async function openWithKeyboard(key = 'Enter') {
  const button = pickerButton()
  act(() => button.focus())
  fireEvent.keyDown(button, { key })
  const menu = await screen.findByRole('menu')
  return { button, menu }
}

export const rowsOf = (menu: HTMLElement) => within(menu).getAllByRole('menuitemradio')
export const searchOf = (menu: HTMLElement) =>
  within(menu).getByRole('searchbox', { name: LABELS.search })
export const rowNamed = (menu: HTMLElement, name: string) =>
  rowsOf(menu).find((row) => row.textContent?.includes(name)) as HTMLElement

// The fixture names in the rows, in the order shown (tree mode: a row holds only its own name).
export const shown = (menu: HTMLElement) =>
  rowsOf(menu).map((row) => NAMES.find((name) => row.textContent?.includes(name)))

export const focusRow = (menu: HTMLElement, name: string) => {
  const row = rowNamed(menu, name)
  act(() => row.focus())
  return row
}

export const waitForSearchFocus = (menu: HTMLElement) =>
  waitFor(() => expect(document.activeElement).toBe(searchOf(menu)))

export const closed = () => waitFor(() => expect(screen.queryByRole('menu')).toBeNull())

export function rightToLeft() {
  document.documentElement.dir = 'rtl'
  onTestFinished(() => {
    document.documentElement.dir = ''
  })
}

// What the company avatar of a name shows (its initials), to compare with what a row or the button shows.
export const avatarText = (name: string) =>
  renderToString(<Avatar kind="company" name={name} />).replace(/<[^>]+>/g, '')

export const avatarOf = (element: HTMLElement) =>
  element.querySelector('[data-kind="company"]')?.textContent
