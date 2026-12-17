// @ts-expect-error packages/ui has no Node types; the CSS imports come back empty under Vitest
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync('src/styles/tokens.css', 'utf8')

describe('field fill and line', () => {
  it('light and dark define the line on the four sides and the border; the soft fill is in both too', () => {
    for (const name of ['field-soft', 'field-line', 'field-border']) {
      expect(css.match(new RegExp(`^[ ]+--${name}: (?:#|rgba)`, 'gm'))).toHaveLength(2)
    }
  })

  it('a field alternates with what it sits on: --surface on the page and the drawer, the soft fill on a surface', () => {
    expect(css).toMatch(/:root \{[^}]*--field-bg: var\(--surface\);/s)
    expect(css).toMatch(
      /\[data-slot="card"\],\s*dialog:not\(\[data-slot="drawer"\]\),\s*\[role="menu"\]\s*\{\s*--field-bg: var\(--field-soft\);/,
    )
  })

  it('the drawer is a layer of the page colour in both themes, and the dark scrim is heavier', () => {
    expect(css).toMatch(/:root \{[^}]*--drawer: var\(--chrome\);/s)
    expect(css).not.toMatch(/\.dark \{[^}]*--drawer:/s)
    expect(css).toMatch(/\.dark \{[^}]*--scrim: rgba\(0, 0, 0, 0\.62\);/s)
  })

  it('a field has no alternating-fill token of the old kind and no bottom-line shadow any more', () => {
    expect(css).not.toContain('--field-bg-on-surface')
    expect(css).not.toContain('inset 0 -1px 0')
    expect(css).not.toContain('--shadow-field-hover')
  })

  it('focus and error are a ring: a 3 px halo around the whole field, with its own halo in error', () => {
    expect(css).toContain('--shadow-field-focus: 0 0 0 3px var(--focus-halo);')
    expect(css).toContain('--shadow-field-error-focus: 0 0 0 3px var(--neg-border);')
    expect(css.match(/^[ ]+--focus-halo: rgba/gm)).toHaveLength(2)
  })

  it('the read-only variants add no specificity, so the focus and error lines of an editable field still win', () => {
    expect(css).toContain('@custom-variant read-only-input (&:where(input:read-only:enabled));')
    expect(css).toContain(
      '@custom-variant has-read-only-input (&:has(:where(input:read-only:enabled)));',
    )
  })
})
