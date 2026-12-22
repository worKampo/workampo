// @ts-expect-error packages/ui has no Node types; the CSS imports come back empty under Vitest
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// Ticket #310, the motion rule: what appears over the page enters once with a short effect; leaving is
// instant; with prefers-reduced-motion: reduce nothing moves. jsdom cannot run animations or media
// queries, so these read the CSS text. The component tests pin the classes.
import { css } from './styles.motion.test-support'

const tokens = readFileSync('src/styles/tokens.css', 'utf8')

// The body of every @keyframes, by brace matching, except the app loader's.
function keyframeBodies(): string[] {
  const bodies: string[] = []
  for (const match of css.matchAll(/@keyframes\s+([\w-]+)\s*\{/g)) {
    if ((match[1] ?? '').startsWith('app-loader')) continue
    let depth = 1
    let end = (match.index ?? 0) + match[0].length
    while (depth > 0 && end < css.length) {
      if (css[end] === '{') depth++
      if (css[end] === '}') depth--
      end++
    }
    bodies.push(css.slice((match.index ?? 0) + match[0].length, end - 1))
  }
  return bodies
}
const keyframes = keyframeBodies()
const some = (test: (body: string) => boolean) => keyframes.some(test)

const animationDeclarations = [
  ...css.matchAll(/(--animate-[\w-]+|(?<![\w-])animation)\s*:\s*([^;]+);/g),
]
  .map((match) => ({ property: match[1] ?? '', value: match[2] ?? '' }))
  // The loops that stand for waiting (the app's loader, the skeleton's shimmer) are not entrances.
  .filter(({ value }) => value.trim() !== 'none' && !/app-loader|skeleton-shimmer/.test(value))

describe('motion tokens and entrances (#310)', () => {
  it('tokens.css defines the durations and the curve', () => {
    expect(tokens).toMatch(/--motion-fast:\s*140ms;/)
    expect(tokens).toMatch(/--motion-unfold:\s*180ms;/)
    expect(tokens).toMatch(/--motion-slow:\s*200ms;/)
    expect(tokens).toMatch(/--ease-out:\s*cubic-bezier\(\s*0?\.2\s*,\s*0\s*,\s*0\s*,\s*1\s*\);/)
  })

  // Ticket 543: the press of a button sinks it, only with motion and only when it can act.
  it('a pressed button sinks 1 px and scales to .97 in 80 ms, only without reduced motion and not when disabled or busy', () => {
    const utility = css.match(/@utility btn-press\s*\{/)
    expect(utility).not.toBeNull()
    let end = (utility?.index ?? 0) + (utility?.[0].length ?? 0)
    let depth = 1
    while (depth > 0 && end < css.length) {
      if (css[end] === '{') depth++
      if (css[end] === '}') depth--
      end++
    }
    const body = css.slice(utility?.index ?? 0, end)
    const press = body.match(/@variant motion-safe\s*\{([\s\S]*)\}\s*\}\s*$/)?.[1]

    expect(body).toMatch(/transform 80ms var\(--ease-out\)/)
    expect(press).toMatch(/:not\(:disabled\):not\(\[aria-busy="true"\]\):active/)
    expect(press).toMatch(/transform:\s*translateY\(1px\)\s*scale\(0\.97\)/)
    // Outside motion-safe nothing moves.
    expect(body.replace(press ?? '', '')).not.toMatch(/translateY/)
  })

  // Ticket #446: the first token of «what opens inside the page» (the options of a menu section),
  // about 150 ms. It is found by its role, not its name: a duration token that is not the older three,
  // and the motion rule names it.
  it('tokens.css defines the token of what opens inside the page, about 150 ms, and the motion rule names it', () => {
    const durations = [...tokens.matchAll(/(--motion-[\w-]+):\s*(\d+)ms;/g)].map((match) => ({
      name: match[1] ?? '',
      ms: Number(match[2]),
    }))
    const inside = durations.filter(
      ({ name }) => !['--motion-fast', '--motion-unfold', '--motion-slow'].includes(name),
    )

    expect(inside.length).toBeGreaterThanOrEqual(1)
    for (const { ms } of inside) expect(Math.abs(ms - 150)).toBeLessThanOrEqual(30)
    const rule = readFileSync('../../docs/design/patterns.md', 'utf8')
    for (const { name } of inside) expect(rule).toContain(name)
  })

  it('the keyframes have the effects of the rule, whatever they are called', () => {
    expect(
      some((body) => /opacity/.test(body) && !/transform|translate|scale|clip-path/.test(body)),
    ).toBe(true) // fade
    expect(css).toMatch(/--menu-from-transform:\s*translateY\(4px\) scale\(0?\.98\)/) // rise
    expect(some((body) => /0?\.97/.test(body) && /opacity/.test(body))).toBe(true) // grow
    expect(css).toMatch(/--menu-from-opacity:\s*0?\.4;/) // unfold down, from opacity .4
    expect(css).toMatch(/--menu-from-clip:\s*inset\(0 0 100% 0 round var\(--radius-xl\)\)/)
    expect(css).toMatch(/--menu-to-clip:\s*inset\(0 round var\(--radius-xl\)\)/) // rounded like the menu
    expect(some((body) => /clip-path:\s*var\(--menu-to-clip\)/.test(body))).toBe(true)
    expect(
      some((body) => /translate(X)?\(|translate:/.test(body) && !/translateY/.test(body)),
    ).toBe(true) // slide
    expect(some((body) => /translateY\(\s*100%\s*\)/.test(body))).toBe(true) // sheet rise
  })

  it('every entrance animation takes its duration and curve from the tokens, never a literal time', () => {
    expect(animationDeclarations.length).toBeGreaterThanOrEqual(1)
    for (const { value } of animationDeclarations) {
      expect(value).not.toMatch(/(^|[\s(])[\d.]+m?s\b/)
      expect(value).toMatch(/var\(--motion-(fast|unfold|slow|section)\)/)
      expect(value).toContain('var(--ease-out)')
    }
  })

  it('entrance animations run only without reduced motion', () => {
    expect(animationDeclarations.length).toBeGreaterThanOrEqual(1)
    const noPreference = [
      ...css.matchAll(/@media[^{]*prefers-reduced-motion:\s*no-preference[^{]*\{/g),
    ]
    for (const { property } of animationDeclarations) {
      // Tailwind theme variables only become an animation through a utility, which the components
      // gate with motion-safe: (their tests). A plain animation property needs the media block.
      if (property.startsWith('--animate-')) continue
      expect(noPreference.length).toBeGreaterThanOrEqual(1)
    }
  })

  it('nothing is animated on close', () => {
    expect(keyframes.length).toBeGreaterThanOrEqual(1)
    expect(css).not.toMatch(/data-\[?state=closed\]?[^{]*\{[^}]*animation/)
  })

  // Ticket #446: the options of a menu section fold with a transition, only with motion.
  it('the fold of a menu section transitions with --motion-section, only inside no-preference', () => {
    const block = css.match(/@media \(prefers-reduced-motion: no-preference\)\s*\{/)
    expect(block).not.toBeNull()
    let end = (block?.index ?? 0) + (block?.[0].length ?? 0)
    let depth = 1
    while (depth > 0 && end < css.length) {
      if (css[end] === '{') depth++
      if (css[end] === '}') depth--
      end++
    }
    const inside = css.slice(block?.index ?? 0, end)
    const outside = css.replace(inside, '')

    expect(inside).toMatch(/\.nav-section-fold\s*\{[^}]*transition:[^;}]*var\(--motion-section\)/)
    expect(outside).not.toMatch(/\.nav-section-fold[^{]*\{[^}]*transition/)
  })
})
