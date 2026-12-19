import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { Menu } from '../menu'
import { MenuContent } from '../menu-content'
import { MenuTrigger } from '../menu-trigger'
import { MenuCheckboxItem } from './menu-checkbox-item'

// «Columnas visibles»: the first column checked and disabled so one always stays.
function renderItems({
  onCheckedChange = () => {},
}: {
  onCheckedChange?: (checked: boolean) => void
} = {}) {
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

it('#395 each item is a menuitemcheckbox with aria-checked', () => {
  renderItems()

  const items = screen.getAllByRole('menuitemcheckbox')
  expect(items.map((item) => item.textContent)).toEqual(['Nombre', 'Rol', 'Correo'])
  expect(items.map((item) => item.getAttribute('aria-checked'))).toEqual(['true', 'true', 'false'])
})

it('#395 choosing an item reports the opposite value', () => {
  const onCheckedChange = vi.fn()
  renderItems({ onCheckedChange })

  fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Correo' }))
  expect(onCheckedChange).toHaveBeenLastCalledWith(true)
})

it('#395 an unchecking click reports false', () => {
  const onCheckedChange = vi.fn()
  renderItems({ onCheckedChange })

  fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Rol' }))

  expect(onCheckedChange).toHaveBeenLastCalledWith(false)
})

it('#395 a disabled item is aria-disabled and does not report', () => {
  const onCheckedChange = vi.fn()
  renderItems({ onCheckedChange })
  const locked = screen.getByRole('menuitemcheckbox', { name: 'Nombre' })

  fireEvent.click(locked)

  expect(locked.getAttribute('aria-disabled')).toBe('true')
  expect(onCheckedChange).not.toHaveBeenCalled()
})
