// @ts-expect-error packages/ui has no Node types; the CSS imports come back empty under Vitest
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync('src/styles/tokens.css', 'utf8')

describe('field fill and line', () => {
  it('light and dark define the fill, the line on the four sides and the border', () => {
    for (const name of ['field-bg', 'field-line', 'field-border']) {
      expect(css.match(new RegExp(`^[ ]+--${name}: (?:#|rgba)`, 'gm'))).toHaveLength(2)
    }
  })

  it('the light fill is a translucent tint, so the same one works on white, the page and a card', () => {
    expect(css).toMatch(/:root \{[^}]*--field-bg: rgba\(17, 17, 17, 0\.055\);/s)
  })

  it('the light drawer, which is grey, gives the fields the white surface', () => {
    expect(css).toMatch(
      /:root:not\(\.dark\) \[data-slot="drawer"\]\s*\{\s*--field-bg: var\(--surface\);/,
    )
  })

  it('a field has no alternating fill any more', () => {
    expect(css).not.toContain('--field-bg-on-surface')
  })

  it('hover, focus and error each thicken only the bottom line, with a shadow token', () => {
    for (const state of ['hover', 'focus', 'error'])
      expect(css).toContain(`--shadow-field-${state}: inset 0 -1px 0 var(--`)
  })

  it('the read-only variants add no specificity, so the focus and error lines of an editable field still win', () => {
    expect(css).toContain('@custom-variant read-only-input (&:where(input:read-only:enabled));')
    expect(css).toContain(
      '@custom-variant has-read-only-input (&:has(:where(input:read-only:enabled)));',
    )
  })
})
