import { fireEvent, render, screen } from '@testing-library/react'
import type { ComponentType, ReactNode } from 'react'
import { expect, it, vi } from 'vitest'
import { MenuItem } from '../item/menu-item'
import { Menu } from '../menu'
import { MenuContent } from '../menu-content'
import { MenuTrigger } from '../menu-trigger'

// First wave of #395: `sub/menu-sub.tsx` and `sub/menu-checkbox-item.tsx` do not exist yet. Contract: `MenuSub`
// (Radix `DropdownMenu.Sub`), `MenuSubTrigger` (a `menuitem` with `aria-haspopup`, its label and a chevron) and
// `MenuSubContent` (the submenu's `menu`); `MenuCheckboxItem` (`menuitemcheckbox`, `checked`, `onCheckedChange`, `disabled`).
type Parts = {
  MenuSub: ComponentType<{ children: ReactNode }>
  MenuSubTrigger: ComponentType<{ children: ReactNode; disabled?: boolean }>
  MenuSubContent: ComponentType<{ children: ReactNode }>
}
const SUB = './menu-sub'
const loadParts = async () => (await import(/* @vite-ignore */ SUB)) as Parts

async function renderSub() {
  const { MenuSub, MenuSubTrigger, MenuSubContent } = await loadParts()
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

it.fails('#395 the trigger is a menu item that says it opens a menu, and the submenu starts closed', async () => {
  const { trigger } = await renderSub()

  expect(trigger.getAttribute('aria-haspopup')).toBe('menu')
  expect(trigger.getAttribute('aria-expanded')).toBe('false')
  expect(screen.queryByRole('menuitem', { name: 'Nombre' })).toBeNull()
})

it.fails('#395 ArrowRight on the trigger opens the submenu', async () => {
  const { trigger } = await renderSub()

  fireEvent.keyDown(trigger, { key: 'ArrowRight' })

  expect(await screen.findByRole('menuitem', { name: 'Nombre' })).toBeTruthy()
  expect(screen.getAllByRole('menu')).toHaveLength(2)
  expect(trigger.getAttribute('aria-expanded')).toBe('true')
})

it.fails('#395 a click on the trigger opens it and Escape in the submenu closes only the submenu', async () => {
  const { trigger } = await renderSub()

  fireEvent.click(trigger)
  const item = await screen.findByRole('menuitem', { name: 'Nombre' })
  fireEvent.keyDown(item, { key: 'Escape' })

  expect(screen.queryByRole('menuitem', { name: 'Nombre' })).toBeNull()
  expect(screen.getByRole('menuitem', { name: 'Exportar' })).toBeTruthy()
})

it.fails('#395 choosing an item of the submenu runs its action', async () => {
  const { trigger, onSelect } = await renderSub()

  fireEvent.keyDown(trigger, { key: 'ArrowRight' })
  fireEvent.click(await screen.findByRole('menuitem', { name: 'Nombre' }))

  expect(onSelect).toHaveBeenCalledOnce()
})
