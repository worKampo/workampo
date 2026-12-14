import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { runsWith } from '../styles/motion.test-support'
import { AlertDialog } from './alert-dialog'

// Ticket #310: the dialog grows from 0.97 with --motion-fast from sm up; on phone (the base, mobile first)
// it rises from the bottom with --motion-slow; its scrim fades; only with motion. jsdom runs no
// animation, so the classes are the contract.
async function renderDialog() {
  render(
    <AlertDialog
      open
      title="Reload"
      description="A new version."
      actions={<button type="button">Go</button>}
    />,
  )
  return (await screen.findByRole('alertdialog')).className.split(/\s+/)
}

const animations = (classes: string[]) => classes.filter((name) => /animate-/.test(name))

describe('alert dialog entrance (#310)', () => {
  it.fails('from sm up it grows with --motion-fast, only with motion', async () => {
    const grow = animations(await renderDialog()).filter(
      (name) =>
        name.includes('sm:') && name.includes('motion-safe:') && !name.includes('backdrop:'),
    )

    expect(grow.length).toBeGreaterThanOrEqual(1)
    expect(runsWith(grow, '--motion-fast')).toBe(true)
  })

  it.fails('on phone, the base, it rises from the bottom with --motion-slow, only with motion', async () => {
    const rise = animations(await renderDialog()).filter(
      (name) =>
        name.includes('motion-safe:') &&
        !name.includes('sm:') &&
        !name.includes('md:') &&
        !name.includes('backdrop:'),
    )

    expect(rise.length).toBeGreaterThanOrEqual(1)
    expect(runsWith(rise, '--motion-slow')).toBe(true)
  })

  it.fails('the scrim fades, only with motion', async () => {
    const scrim = animations(await renderDialog()).filter(
      (name) => name.includes('backdrop:') && name.includes('motion-safe:'),
    )

    expect(scrim.length).toBeGreaterThanOrEqual(1)
    expect(runsWith(scrim, '--motion-slow')).toBe(true)
  })

  it.fails('no animation class is outside motion-safe', async () => {
    const all = animations(await renderDialog())

    expect(all.length).toBeGreaterThanOrEqual(3)
    for (const name of all) {
      expect(name).toContain('motion-safe:')
      expect(name).not.toContain('closed')
    }
  })
})
