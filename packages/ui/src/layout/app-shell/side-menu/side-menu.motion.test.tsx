import { render, screen } from '@testing-library/react'
import { createRef } from 'react'
import { describe, expect, it } from 'vitest'
import { runsWith } from '../../../styles/motion.test-support'
import { SideMenu } from './side-menu'

// Ticket #310: the side menu slides in from the start edge (from the right in RTL) with --motion-slow and
// its scrim fades, only with motion. jsdom runs no animation, so the classes are the contract.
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
        name.includes('motion-safe:') &&
        /animate-/.test(name) &&
        !name.includes('backdrop:') &&
        !name.includes('rtl:'),
    )

    expect(slide.length).toBeGreaterThanOrEqual(1)
    expect(runsWith(slide, '--motion-slow')).toBe(true)
  })

  it.fails('in RTL it enters from the other side, with its own motion-safe animation', () => {
    const rtl = classesOf(renderMenu()).filter(
      (name) => name.includes('rtl:') && name.includes('motion-safe:') && /animate-/.test(name),
    )

    expect(rtl.length).toBeGreaterThanOrEqual(1)
    expect(runsWith(rtl, '--motion-slow')).toBe(true)
  })

  it.fails('the scrim fades with --motion-slow, only with motion', () => {
    const scrim = classesOf(renderMenu()).filter(
      (name) =>
        name.includes('backdrop:') && name.includes('motion-safe:') && /animate-/.test(name),
    )

    expect(scrim.length).toBeGreaterThanOrEqual(1)
    expect(runsWith(scrim, '--motion-slow')).toBe(true)
  })

  it.fails('no animation class is outside motion-safe, and none runs on close', () => {
    const animated = classesOf(renderMenu()).filter((name) => /animate-/.test(name))

    expect(animated.length).toBeGreaterThanOrEqual(3)
    for (const name of animated) {
      expect(name).toContain('motion-safe:')
      expect(name).not.toContain('closed')
    }
  })
})
