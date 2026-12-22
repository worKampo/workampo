import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { css, runsWith } from '../../styles/styles.motion.test-support'
import { MenuItem } from './item/_shared/menu-item'
import { Menu } from './menu'
import { MenuContent } from './menu.content'
import { MenuTrigger } from './menu.trigger'

// Ticket #310: an open menu enters once, from its side: hanging down it unfolds (--motion-unfold),
// rising it rises (--motion-fast). Closing is instant. Gated by motion-safe:. One animation name for both
// sides: a side change only changes custom properties, so it never plays again. jsdom runs no animation,
// so the classes and the CSS text are the contract.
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

const animations = (menu: HTMLElement) =>
  menu.className.split(/\s+/).filter((name) => /animate-/.test(name))

// What the side rule of menu-side sets: its duration token.
function sideDuration(side: string): string {
  const rule = css.match(new RegExp(`data-side="${side}"\\]\\s*\\{([^}]*)\\}`))?.[1] ?? ''
  return rule.match(/animation-duration:\s*var\((--motion-[\w-]+)\)/)?.[1] ?? ''
}

// The declarations of a side's rule.
const sideRule = (side: string) =>
  css.match(new RegExp(`data-side="${side}"\\]\\s*\\{([^}]*)\\}`))?.[1] ?? ''

describe('menu entrance (#310)', () => {
  it('the rising side has no clip, so its shadow is not cut while it rises', () => {
    expect(sideRule('top')).toMatch(/--menu-from-clip:\s*none;/)
    expect(sideRule('top')).toMatch(/--menu-to-clip:\s*none;/)
    expect(sideRule('bottom')).toMatch(/--menu-to-clip:\s*inset\(0 round var\(--radius-xl\)\)/)
  })

  it('has one motion-safe animation, whose name does not depend on data-side', async () => {
    const menu = await openMenu()
    const classes = animations(menu)

    expect(classes).toHaveLength(1)
    expect(classes[0]).not.toContain('data-[side')
    expect(runsWith(classes, '--motion-unfold')).toBe(true) // the default duration, bottom's
  })

  it('keeps the same animation when Radix turns the menu while it is open', async () => {
    const menu = await openMenu()
    const before = animations(menu)

    menu.setAttribute('data-side', 'top')
    expect(animations(menu)).toEqual(before)
    menu.setAttribute('data-side', 'bottom')
    expect(animations(menu)).toEqual(before)
    expect(menu.className).toContain('menu-side')
  })

  it('each side gets its duration token: bottom unfolds, top rises', () => {
    expect(sideDuration('bottom')).toBe('--motion-unfold')
    expect(sideDuration('top')).toBe('--motion-fast')
  })

  it('every animation class of the menu is motion-safe and has no exit animation', async () => {
    const menu = await openMenu()

    for (const name of animations(menu)) {
      expect(name).toContain('motion-safe:')
      expect(name).not.toContain('data-[state=closed]')
    }
    expect(menu.className).not.toContain('data-[state=closed]')
  })
})
