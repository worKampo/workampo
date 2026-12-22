import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { MenuItem } from './item/_shared/menu-item'
import { Menu } from './menu'
import { MenuContent } from './menu.content'
import { MenuTrigger } from './menu.trigger'

// docs/design/components.md, "Popover and menu", E2: a danger item is drawn in `--neg`.
it('E2 a danger item is red, also highlighted, and the others keep the plain colour', async () => {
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

  // One text colour per item: two would let the stylesheet's order, not the variant, decide.
  const danger = (await screen.findByRole('menuitem', { name: 'Desactivar…' })).className.split(' ')
  expect(danger).toEqual(expect.arrayContaining(['text-neg', 'data-highlighted:text-neg']))
  expect(danger).not.toContain('text-text-1')
  expect(danger).not.toContain('data-highlighted:text-text')
  const plain = screen.getByRole('menuitem', { name: 'Mover…' }).className.split(' ')
  expect(plain).toEqual(expect.arrayContaining(['text-text-1', 'data-highlighted:text-text']))
  expect(plain).not.toContain('text-neg')
})
