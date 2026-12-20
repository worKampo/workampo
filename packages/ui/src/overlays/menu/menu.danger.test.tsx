import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { MenuItem } from './item/menu-item'
import { Menu } from './menu'
import { MenuContent } from './menu-content'
import { MenuTrigger } from './menu-trigger'

// docs/design/components.md, "Popover and menu": a danger item is drawn in `--neg`.
it('@id:companies-73-13 a danger item is red and the others are not', async () => {
  render(
    <Menu open>
      <MenuTrigger asChild>
        <button type="button">Acciones</button>
      </MenuTrigger>
      <MenuContent>
        <MenuItem>Mover…</MenuItem>
        <MenuItem danger>Desactivar…</MenuItem>
      </MenuContent>
    </Menu>,
  )

  expect((await screen.findByRole('menuitem', { name: 'Desactivar…' })).className).toContain(
    'text-neg',
  )
  expect(screen.getByRole('menuitem', { name: 'Mover…' }).className).not.toContain('text-neg')
})
