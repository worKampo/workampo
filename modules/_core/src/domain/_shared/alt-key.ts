// The code (`altKey`, «Código» on screen) of a person or a company: three consonants, a hyphen and four
// digits, in capitals (`BKR-4827`). No vowels, so no words come out, and no Ñ or Q (ADR-0095).
export const ALT_KEY_CONSONANTS = 'BCDFGHJKLMNPRSTVWXYZ'

const DIGITS = '0123456789'
const FORMAT = /^[BCDFGHJKLMNPRSTVWXYZ]{3}-[0-9]{4}$/
// Only ASCII letters, digits, spaces and hyphens are read: a look-alike of another script is no code.
const TYPED = /^[A-Za-z0-9 -]{1,32}$/

// A whole number in [0, max).
type RandomInt = (max: number) => number

// Uniform: draws that would favour the low numbers are thrown away.
const cryptoRandomInt: RandomInt = (max) => {
  const limit = 2 ** 32 - (2 ** 32 % max)
  const draw = new Uint32Array(1)
  do crypto.getRandomValues(draw)
  while ((draw[0] ?? limit) >= limit)

  return (draw[0] ?? 0) % max
}

// One draw per character, in order: random, never sequential, already in its normal form.
export function newAltKey(randomInt: RandomInt = cryptoRandomInt): string {
  const pick = (alphabet: string) => alphabet[randomInt(alphabet.length)] ?? ''
  const letters = [0, 1, 2].map(() => pick(ALT_KEY_CONSONANTS)).join('')
  const digits = [0, 1, 2, 3].map(() => pick(DIGITS)).join('')

  return `${letters}-${digits}`
}

// A code as typed: any case, without the hyphen or with spaces, and an O or an I among the digits
// counts as 0 or 1. The canonical code, or null when the text is not one.
export function normalizeAltKey(text: string): string | null {
  if (!TYPED.test(text)) return null

  const compact = text.replace(/[ -]/g, '').toUpperCase()
  const digits = compact.slice(3).replace(/O/g, '0').replace(/I/g, '1')
  const code = `${compact.slice(0, 3)}-${digits}`

  return FORMAT.test(code) ? code : null
}
