import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { MenuItem } from '../item/menu-item'
import { Menu } from '../menu'
import { MenuContent } from '../menu-content'
import { MenuTrigger } from '../menu-trigger'
import { MenuSub, MenuSubContent, MenuSubTrigger } from './menu-sub'

// `MenuSub` opens a submenu from a `menuitem` with `aria-haspopup`; Escape inside closes only the submenu.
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
