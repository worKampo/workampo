import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { runsWith } from '../../styles/motion.test-support'
import { MenuItem } from './item/menu-item'
import { Menu } from './menu'
import { MenuContent } from './menu-content'
import { MenuTrigger } from './menu-trigger'

// Ticket #310: an open menu enters once, from its side: hanging down it unfolds (--motion-unfold),
// rising it rises (--motion-fast). Closing is instant. Gated by motion-safe:. jsdom runs no animation,
// so the classes are the contract.
async function openMenu() {
  render(
    <Menu>
      <MenuTrigger>Ana</MenuTrigger>
      <MenuContent>
        <MenuItem>Cerrar sesión</MenuItem>
      </MenuContent>
    </Menu>,
  )
  fireEvent.keyDown(screen.getByRole('button', { name: 'Ana' }), { key: 'Enter' })
  return screen.findByRole('menu')
}

function classesFor(menu: HTMLElement, side: string) {
  return menu.className
    .split(/\s+/)
    .filter((name) => name.includes(`data-[side=${side}]`) && name.includes('motion-safe:'))
}

describe('menu entrance (#310)', () => {
  it.fails('opening to the bottom unfolds down with --motion-unfold, only with motion', async () => {
    const menu = await openMenu()
    const classes = classesFor(menu, 'bottom')

    expect(classes.length).toBeGreaterThanOrEqual(1)
    expect(runsWith(classes, '--motion-unfold')).toBe(true)
  })

  it.fails('opening to the top rises with --motion-fast, only with motion', async () => {
    const menu = await openMenu()
    const classes = classesFor(menu, 'top')

    expect(classes.length).toBeGreaterThanOrEqual(1)
    expect(runsWith(classes, '--motion-fast')).toBe(true)
  })

  it.fails('every animation class of the menu is motion-safe and has no exit animation', async () => {
    const menu = await openMenu()
    const animated = menu.className.split(/\s+/).filter((name) => /animate-/.test(name))

    expect(animated.length).toBeGreaterThanOrEqual(2)
    for (const name of animated) {
      expect(name).toContain('motion-safe:')
      expect(name).not.toContain('data-[state=closed]')
    }
    expect(menu.className).not.toContain('data-[state=closed]')
  })
})
