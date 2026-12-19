import { fireEvent, render, screen } from '@testing-library/react'
import type { ComponentType, ReactNode } from 'react'
import { expect, it, vi } from 'vitest'
import { Menu } from '../menu'
import { MenuContent } from '../menu-content'
import { MenuTrigger } from '../menu-trigger'

// First wave of #395: `sub/menu-checkbox-item.tsx` does not exist yet («Columnas visibles»: the first column checked and
// disabled so one always stays, #395). Contract: `MenuCheckboxItem` takes `checked`, `onCheckedChange` and `disabled`.
type ItemProps = {
  checked: boolean
  onCheckedChange?: (checked: boolean) => void
  disabled?: boolean
  children: ReactNode
}
const ITEM = './menu-checkbox-item'
const loadItem = async () =>
  (await import(/* @vite-ignore */ ITEM)).MenuCheckboxItem as ComponentType<ItemProps>

async function renderItems({
  onCheckedChange = () => {},
}: {
  onCheckedChange?: (checked: boolean) => void
} = {}) {
  const MenuCheckboxItem = await loadItem()
  render(
    <Menu>
      <MenuTrigger>Columnas</MenuTrigger>
      <MenuContent>
        <MenuCheckboxItem checked disabled>
          Nombre
        </MenuCheckboxItem>
        <MenuCheckboxItem checked onCheckedChange={onCheckedChange}>
          Rol
        </MenuCheckboxItem>
        <MenuCheckboxItem checked={false} onCheckedChange={onCheckedChange}>
          Correo
        </MenuCheckboxItem>
      </MenuContent>
    </Menu>,
  )
  fireEvent.keyDown(screen.getByRole('button', { name: 'Columnas' }), { key: 'Enter' })

  return screen.findByRole('menu')
}

it.fails('#395 each item is a menuitemcheckbox with aria-checked', async () => {
  await renderItems()

  const items = screen.getAllByRole('menuitemcheckbox')
  expect(items.map((item) => item.textContent)).toEqual(['Nombre', 'Rol', 'Correo'])
  expect(items.map((item) => item.getAttribute('aria-checked'))).toEqual(['true', 'true', 'false'])
})

it.fails('#395 choosing an item reports the opposite value', async () => {
  const onCheckedChange = vi.fn()
  await renderItems({ onCheckedChange })

  fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Correo' }))
  expect(onCheckedChange).toHaveBeenLastCalledWith(true)
})

it.fails('#395 an unchecking click reports false', async () => {
  const onCheckedChange = vi.fn()
  await renderItems({ onCheckedChange })

  fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Rol' }))

  expect(onCheckedChange).toHaveBeenLastCalledWith(false)
})

it.fails('#395 a disabled item is aria-disabled and does not report', async () => {
  const onCheckedChange = vi.fn()
  await renderItems({ onCheckedChange })
  const locked = screen.getByRole('menuitemcheckbox', { name: 'Nombre' })

  fireEvent.click(locked)

  expect(locked.getAttribute('aria-disabled')).toBe('true')
  expect(onCheckedChange).not.toHaveBeenCalled()
})
