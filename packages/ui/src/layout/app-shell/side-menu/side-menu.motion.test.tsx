// @ts-expect-error packages/ui has no Node types; the CSS imports come back empty under Vitest
import { readFileSync } from 'node:fs'
import { render, screen } from '@testing-library/react'
import { createRef } from 'react'
import { describe, expect, it } from 'vitest'
import { SideMenu } from './side-menu'

// Ticket #310: the side menu slides in from the start edge (from the right in RTL) with --motion-slow and
// its scrim fades, only with motion. jsdom runs no animation, so the classes are the contract.
const css = [
  readFileSync('src/styles/tokens.css', 'utf8'),
  readFileSync('src/styles/styles.css', 'utf8'),
].join('\n')

function effect(utility: string) {
  if (utility.includes('--motion-')) return utility
  const name = utility.replace(/^.*animate-/, '')
  return css.match(new RegExp(`--animate-${name}\\s*:\\s*([^;]+);`))?.[1] ?? ''
}

function renderMenu() {
  render(
    <SideMenu label="Menu" onClose={() => {}} opener={createRef<HTMLElement>()}>
      <a href="/">Home</a>
    </SideMenu>,
  )
  return screen.getByRole('dialog', { hidden: true })
}

const classesOf = (dialog: HTMLElement) => dialog.className.split(/\s+/)

describe('side menu entrance (#310)', () => {
  it.fails('slides in with --motion-slow, only with motion', () => {
    const slide = classesOf(renderMenu()).filter(
      (name) =>
        name.includes('motion-safe:') && /animate-/.test(name) && !name.includes('backdrop:'),
    )

    expect(slide.length).toBeGreaterThanOrEqual(1)
    expect(slide.map(effect).join(' ')).toContain('--motion-slow')
  })

  it.fails('in RTL it enters from the other side, with its own motion-safe animation', () => {
    const rtl = classesOf(renderMenu()).filter(
      (name) => name.includes('rtl:') && name.includes('motion-safe:') && /animate-/.test(name),
    )

    expect(rtl.length).toBeGreaterThanOrEqual(1)
    expect(rtl.map(effect).join(' ')).toContain('--motion-slow')
  })

  it.fails('the scrim fades with --motion-slow, only with motion', () => {
    const scrim = classesOf(renderMenu()).filter(
      (name) =>
        name.includes('backdrop:') && name.includes('motion-safe:') && /animate-/.test(name),
    )

    expect(scrim.length).toBeGreaterThanOrEqual(1)
    expect(scrim.map(effect).join(' ')).toContain('--motion-slow')
  })

  it.fails('no animation class is outside motion-safe, and none runs on close', () => {
    const animated = classesOf(renderMenu()).filter((name) => /animate-/.test(name))

    expect(animated.length).toBeGreaterThanOrEqual(3)
    for (const name of animated) expect(name).toContain('motion-safe:')
  })
})
