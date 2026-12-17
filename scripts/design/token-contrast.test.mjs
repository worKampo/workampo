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

// A token that points at another one (--drawer is the page's own colour, --field-bg is the surface).
for (const tokens of Object.values(themes))
  for (const [name, value] of Object.entries(tokens)) {
    const target = value.match(/^var\(--([\w-]+)\)$/)?.[1]
    if (target) tokens[name] = tokens[target]
  }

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

// A field takes --surface on the page and the drawer, and the translucent soft fill on a surface (a card, a table, a
// dialog, a menu): the fill is checked over each place it can be. --text-3 is the disabled text, and a disabled field has
// no fill, so it is not checked on the fill.
const FIELD_ON = [
  ['page', 'surface', 'bg'],
  ['page-grey', 'surface', 'chrome'],
  ['soft', 'field-soft', 'surface'],
  ['soft-hover', 'field-soft', 'surface-hover'],
]
const BACKGROUNDS = [
  'bg',
  'chrome',
  'surface',
  'surface-hover',
  'drawer',
  ...FIELD_ON.map(([name]) => `field-on-${name}`),
]
const hex = (rgb) => `#${rgb.map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`

for (const tokens of Object.values(themes))
  for (const [name, fill, base] of FIELD_ON)
    tokens[`field-on-${name}`] = hex(over(parse(tokens[fill]), parse(tokens[base])))

const TEXT = ['text', 'text-1', 'text-1b', 'text-2', 'text-3']

test('the contrast formula gives 21:1 for black on white', () => {
  assert.equal(contrast({ a: '#000000', b: '#ffffff' }, ['a', 'b']), 21)
})

for (const [theme, tokens] of Object.entries(themes)) {
  describe(`${theme} theme`, () => {
    for (const back of BACKGROUNDS) {
      test(`text tokens on --${back} reach 4.5:1`, () => {
        for (const text of TEXT.filter((t) => !(back.startsWith('field-on-') && t === 'text-3'))) {
          const ratio = contrast(tokens, [text, back])
          assert.ok(ratio >= 4.5, `--${text} on --${back}: ${ratio.toFixed(2)}`)
        }
      })

      // The line is told apart from what is around the field, not from its own fill.
      test(`--field-border on --${back} reaches 3:1`, {
        skip: back.startsWith('field-on-'),
      }, () => {
        const ratio = contrast(tokens, ['field-border', back])
        assert.ok(ratio >= 3, `--field-border on --${back}: ${ratio.toFixed(2)}`)
      })

      // The line is told apart from what is around the field, not from its own fill.
      test(`--field-line on --${back} reaches 3:1`, { skip: back.startsWith('field-on-') }, () => {
        const ratio = contrast(tokens, ['field-line', back])
        assert.ok(ratio >= 3, `--field-line on --${back}: ${ratio.toFixed(2)}`)
      })
    }

    test('--info, the colour of every spinner, reaches 7:1 on the page and the surfaces', () => {
      for (const back of ['bg', 'chrome', 'surface']) {
        const ratio = contrast(tokens, ['info', back])
        assert.ok(ratio >= 7, `--info on --${back}: ${ratio.toFixed(2)}`)
      }
    })

    test('--on-ui on --ui reaches 4.5:1', () => {
      assert.ok(contrast(tokens, ['on-ui', 'ui']) >= 4.5)
    })
  })
}
