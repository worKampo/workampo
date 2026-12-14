// @ts-expect-error packages/ui has no Node types; the CSS imports come back empty under Vitest
import { readFileSync } from 'node:fs'
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { MenuItem } from './item/menu-item'
import { Menu } from './menu'
import { MenuContent } from './menu-content'
import { MenuTrigger } from './menu-trigger'

// Ticket #310: an open menu enters once, from its side: hanging down it unfolds (--motion-unfold),
// rising it rises (--motion-fast). Closing is instant. Gated by motion-safe:. jsdom runs no animation,
// so the classes are the contract.
const css = [
  readFileSync('src/styles/tokens.css', 'utf8'),
  readFileSync('src/styles/styles.css', 'utf8'),
].join('\n')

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

// A class may carry the token in an arbitrary value, or name a Tailwind `--animate-*` theme variable
// that does.
function effect(utility: string) {
  if (utility.includes('--motion-')) return utility
  const name = utility.replace(/^.*animate-/, '')
  return css.match(new RegExp(`--animate-${name}\\s*:\\s*([^;]+);`))?.[1] ?? ''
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
    expect(classes.map(effect).join(' ')).toContain('--motion-unfold')
  })

  it.fails('opening to the top rises with --motion-fast, only with motion', async () => {
    const menu = await openMenu()
    const classes = classesFor(menu, 'top')

    expect(classes.length).toBeGreaterThanOrEqual(1)
    expect(classes.map(effect).join(' ')).toContain('--motion-fast')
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
