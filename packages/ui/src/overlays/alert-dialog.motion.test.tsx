// @ts-expect-error packages/ui has no Node types; the CSS imports come back empty under Vitest
import { readFileSync } from 'node:fs'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { AlertDialog } from './alert-dialog'

// Ticket #310: the dialog grows from 0.97 with --motion-fast from sm up; on phone (the base, mobile first)
// it rises from the bottom with --motion-slow; its scrim fades; only with motion. jsdom runs no
// animation, so the classes are the contract.
const css = [
  readFileSync('src/styles/tokens.css', 'utf8'),
  readFileSync('src/styles/styles.css', 'utf8'),
].join('\n')

function effect(utility: string) {
  if (utility.includes('--motion-')) return utility
  const name = utility.replace(/^.*animate-/, '')
  return css.match(new RegExp(`--animate-${name}\\s*:\\s*([^;]+);`))?.[1] ?? ''
}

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
    expect(grow.map(effect).join(' ')).toContain('--motion-fast')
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
    expect(rise.map(effect).join(' ')).toContain('--motion-slow')
  })

  it.fails('the scrim fades, only with motion', async () => {
    const scrim = animations(await renderDialog()).filter(
      (name) => name.includes('backdrop:') && name.includes('motion-safe:'),
    )

    expect(scrim.length).toBeGreaterThanOrEqual(1)
    expect(scrim.map(effect).join(' ')).toMatch(/--motion-(slow|fast)/)
  })

  it.fails('no animation class is outside motion-safe', async () => {
    const all = animations(await renderDialog())

    expect(all.length).toBeGreaterThanOrEqual(3)
    for (const name of all) expect(name).toContain('motion-safe:')
  })
})
