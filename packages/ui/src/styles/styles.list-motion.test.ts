import { describe, expect, it } from 'vitest'
import { css } from './styles.motion.test-support'

// #395, the list's motion: jsdom runs neither animations nor media queries, so these read the CSS text.
const keyframes = (name: string) =>
  css.match(new RegExp(`@keyframes ${name}\\s*\\{([\\s\\S]*?)\\n\\}`))?.[1] ?? ''
const noPreference = css.slice(css.lastIndexOf('@media (prefers-reduced-motion: no-preference)'))

describe('the list motion (#395)', () => {
  it('a folding row fades once: its cells only lose padding and lines, never their opacity', () => {
    expect(keyframes('row-fold')).toMatch(/opacity:\s*0/)
    expect(keyframes('row-fold-lines')).not.toMatch(/opacity/)
    expect(noPreference).toMatch(/tr\.row-fold > td\s*\{\s*animation-name:\s*row-fold-lines/)
    expect(css).not.toMatch(/\.row-fold > \*/)
  })

  it("each cell's content collapses its grid row from 1fr to 0fr, so fixed-size children reach 0 height", () => {
    expect(keyframes('row-fold-cell')).toMatch(/to\s*\{\s*grid-template-rows:\s*0fr/)
    expect(noPreference).toMatch(
      /\.row-fold \.row-fold-cell\s*\{\s*animation-name:\s*row-fold-cell/,
    )
    expect(noPreference).toMatch(/animation-duration:\s*var\(--motion-slow\)/)
  })

  it("the filter panel's levels slide from the end side, mirrored in RTL", () => {
    expect(keyframes('level-in')).toMatch(/translateX\(calc\(16px \* var\(--level-sign\)\)\)/)
    expect(keyframes('level-back')).toMatch(/translateX\(calc\(-16px \* var\(--level-sign\)\)\)/)
    expect(css).toMatch(
      /\.level-in:dir\(rtl\),\s*\.level-back:dir\(rtl\)\s*\{\s*--level-sign:\s*-1/,
    )
  })
})
