// @ts-expect-error packages/ui has no Node types; the CSS imports come back empty under Vitest
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync('src/styles/tokens.css', 'utf8')

describe('field container alternation', () => {
  it('a card gives the fields the on-surface background', () => {
    expect(css).toMatch(/\[data-slot="card"\]\s*\{\s*--field-bg: var\(--field-bg-on-surface\);/)
  })

  it('light and dark define both backgrounds and a field border', () => {
    for (const name of ['field-bg', 'field-bg-on-surface', 'field-border']) {
      expect(css.match(new RegExp(`^[ ]+--${name}: #`, 'gm'))).toHaveLength(2)
    }
  })
})
