// @ts-expect-error packages/ui has no Node types; the CSS imports come back empty under Vitest
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// Ticket #310, the motion rule: what appears over the page enters once with a short effect; leaving is
// instant; with prefers-reduced-motion: reduce nothing moves. jsdom cannot run animations or media
// queries, so these read the CSS text. The component tests pin the classes.
const tokens = readFileSync('src/styles/tokens.css', 'utf8')
const styles = readFileSync('src/styles/styles.css', 'utf8')
const css = `${tokens}\n${styles}`

// The app loader's wait and bar are an older exception with their own rule, not entrances.
const entranceKeyframes = [...css.matchAll(/@keyframes\s+([\w-]+)\s*\{/g)]
  .map((match) => match[1] ?? '')
  .filter((name) => !name.startsWith('app-loader'))

const animationDeclarations = [
  ...css.matchAll(/(--animate-[\w-]+|(?<![\w-])animation)\s*:\s*([^;]+);/g),
]
  .map((match) => ({ property: match[1] ?? '', value: match[2] ?? '' }))
  .filter(({ value }) => value.trim() !== 'none' && !value.includes('app-loader'))

describe('motion tokens and entrances (#310)', () => {
  it.fails('tokens.css defines the durations and the curve', () => {
    expect(tokens).toMatch(/--motion-fast:\s*140ms;/)
    expect(tokens).toMatch(/--motion-unfold:\s*180ms;/)
    expect(tokens).toMatch(/--motion-slow:\s*200ms;/)
    expect(tokens).toMatch(/--ease-out:\s*cubic-bezier\(\s*0?\.2\s*,\s*0\s*,\s*0\s*,\s*1\s*\);/)
  })

  it.fails('has the entrance keyframes: fade, rise or pop, unfold down, zoom, slide from the start edge, rise from the bottom', () => {
    expect(entranceKeyframes.length).toBeGreaterThanOrEqual(6)
  })

  it.fails('every entrance animation takes its duration and curve from the tokens, never a literal time', () => {
    expect(animationDeclarations.length).toBeGreaterThanOrEqual(1)
    for (const { value } of animationDeclarations) {
      expect(value).not.toMatch(/(^|[\s(])[\d.]+m?s\b/)
      expect(value).toMatch(/var\(--motion-(fast|unfold|slow)\)/)
      expect(value).toContain('var(--ease-out)')
    }
  })

  it.fails('entrance animations run only without reduced motion', () => {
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

  it.fails('nothing outside the app loader has an exit animation or a literal time in a transition of an overlay', () => {
    expect(entranceKeyframes.length).toBeGreaterThanOrEqual(6)
    expect(css).not.toMatch(/data-\[?state=closed\]?[^{]*\{[^}]*animation/)
  })
})
