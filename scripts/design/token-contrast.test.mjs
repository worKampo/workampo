// WCAG 2.2 contrast of the token pairs the app draws, in both themes (ticket 208): text 4.5:1, control borders 3:1.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, test } from 'node:test'

// A path, not new URL(): knip follows new URL() as an import and then wants the CSS's own imports listed.
const css = readFileSync(
  join(import.meta.dirname, '../../packages/ui/src/styles/tokens.css'),
  'utf8',
)

function block(selector) {
  const body = css.split(`\n${selector} {`)[1]?.split('\n}')[0] ?? ''
  return Object.fromEntries([...body.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, k, v]) => [k, v]))
}

const light = block(':root')
const themes = { light, dark: { ...light, ...block('.dark') } }

function parse(value) {
  const hex = value?.match(/^#([0-9a-f]{6})$/i)?.[1]
  if (hex) return [0, 2, 4].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)).concat(1)
  const rgba = value?.match(/^rgba\(([^)]+)\)$/)?.[1]
  if (rgba) return rgba.split(',').map(Number)
  throw new Error(`not a colour: ${value}`)
}

const over = ([r, g, b, a], [br, bg, bb]) => [
  r * a + br * (1 - a),
  g * a + bg * (1 - a),
  b * a + bb * (1 - a),
]

function luminance(rgb) {
  const [r, g, b] = rgb.map((c) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(tokens, [front, back]) {
  const background = parse(tokens[back])
  const [a, b] = [luminance(over(parse(tokens[front]), background)), luminance(background)]
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}

const BACKGROUNDS = ['bg', 'chrome', 'surface', 'surface-hover', 'drawer', 'field-bg']
const TEXT = ['text', 'text-1', 'text-1b', 'text-2', 'text-3']

test('the contrast formula gives 21:1 for black on white', () => {
  assert.equal(contrast({ a: '#000000', b: '#ffffff' }, ['a', 'b']), 21)
})

for (const [theme, tokens] of Object.entries(themes)) {
  describe(`${theme} theme`, () => {
    for (const back of BACKGROUNDS) {
      test(`text tokens on --${back} reach 4.5:1`, () => {
        for (const text of TEXT) {
          const ratio = contrast(tokens, [text, back])
          assert.ok(ratio >= 4.5, `--${text} on --${back}: ${ratio.toFixed(2)}`)
        }
      })

      test(`--field-border on --${back} reaches 3:1`, () => {
        const ratio = contrast(tokens, ['field-border', back])
        assert.ok(ratio >= 3, `--field-border on --${back}: ${ratio.toFixed(2)}`)
      })
    }

    test('--on-ui on --ui reaches 4.5:1', () => {
      assert.ok(contrast(tokens, ['on-ui', 'ui']) >= 4.5)
    })
  })
}
