import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { MenuItem } from '../../item/_shared/menu-item'
import { Menu } from '../../menu'
import { MenuContent } from '../../menu.content'
import { MenuTrigger } from '../../menu.trigger'
import { MenuCheckboxItem } from '../_shared/menu-checkbox-item'
import { MenuSub, MenuSubContent, MenuSubTrigger } from './menu-sub'

// `MenuSub` opens a submenu from a `menuitem` with `aria-haspopup`; Escape inside closes only the submenu. Then
// `MenuCheckboxItem`.
async function renderSub() {
  const onSelect = vi.fn()
  render(
    <Menu>
      <MenuTrigger>Opciones</MenuTrigger>
      <MenuContent>
        <MenuItem onSelect={onSelect}>Exportar</MenuItem>
        <MenuSub>
          <MenuSubTrigger>Columnas visibles</MenuSubTrigger>
          <MenuSubContent>
            <MenuItem onSelect={onSelect}>Nombre</MenuItem>
          </MenuSubContent>
        </MenuSub>
      </MenuContent>
    </Menu>,
  )
  fireEvent.keyDown(screen.getByRole('button', { name: 'Opciones' }), { key: 'Enter' })
  await screen.findByRole('menu')

  return { onSelect, trigger: screen.getByRole('menuitem', { name: 'Columnas visibles' }) }
}

it('#395 the trigger is a menu item that says it opens a menu, and the submenu starts closed', async () => {
  const { trigger } = await renderSub()

  expect(trigger.getAttribute('aria-haspopup')).toBe('menu')
  expect(trigger.getAttribute('aria-expanded')).toBe('false')
  expect(screen.queryByRole('menuitem', { name: 'Nombre' })).toBeNull()
})

it('#395 ArrowRight on the trigger opens the submenu', async () => {
  const { trigger } = await renderSub()

  fireEvent.keyDown(trigger, { key: 'ArrowRight' })

  expect(await screen.findByRole('menuitem', { name: 'Nombre' })).toBeTruthy()
  expect(screen.getAllByRole('menu')).toHaveLength(2)
  expect(trigger.getAttribute('aria-expanded')).toBe('true')
})

it('#395 a click on the trigger opens it and Escape in the submenu closes only the submenu', async () => {
  const { trigger } = await renderSub()

  fireEvent.click(trigger)
  const item = await screen.findByRole('menuitem', { name: 'Nombre' })
  fireEvent.keyDown(item, { key: 'Escape' })

  expect(screen.queryByRole('menuitem', { name: 'Nombre' })).toBeNull()
  expect(screen.getByRole('menuitem', { name: 'Exportar' })).toBeTruthy()
})

it('#395 choosing an item of the submenu runs its action', async () => {
  const { trigger, onSelect } = await renderSub()

  fireEvent.keyDown(trigger, { key: 'ArrowRight' })
  fireEvent.click(await screen.findByRole('menuitem', { name: 'Nombre' }))

  expect(onSelect).toHaveBeenCalledOnce()
})

it('#395 the submenu enters as the menu does: the side effect, only with motion', async () => {
  const { trigger } = await renderSub()

  fireEvent.click(trigger)
  const item = await screen.findByRole('menuitem', { name: 'Nombre' })
  const classes = item.closest('[role="menu"]')?.className.split(/\s+/) ?? []

  expect(classes).toContain('menu-side')
  expect(classes).toContain('motion-safe:animate-menu')
})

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

it('#395 in RTL (the document direction) ArrowLeft opens the submenu and ArrowRight does not', async () => {
  document.documentElement.dir = 'rtl'
  try {
    const { trigger } = await renderSub()

    fireEvent.keyDown(trigger, { key: 'ArrowRight' })
    expect(screen.queryByRole('menuitem', { name: 'Nombre' })).toBeNull()
    fireEvent.keyDown(trigger, { key: 'ArrowLeft' })

    expect(await screen.findByRole('menuitem', { name: 'Nombre' })).toBeTruthy()
  } finally {
    document.documentElement.removeAttribute('dir')
  }
})
