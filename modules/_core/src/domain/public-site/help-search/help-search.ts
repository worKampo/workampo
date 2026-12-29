// Two forms of one word share its root and differ in short endings, counted together: `companies` finds «company»
// (4 letters), and the Spanish `unidad` does not find the Catalan «unitat» (6).
const ENDINGS = 4
const SHORTEST_ROOT = 3

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const parts = (text: string) => plain(text).match(/[\p{L}\p{N}]+/gu) ?? []

/**
 * Whether a guide the search engine gives has every word typed. For a word no guide has, the engine settles for
 * its beginning («el» for `elefante`), so what it says it found is compared with what was typed.
 */
export function hasEveryWord(
  typed: string,
  { content, locations }: { content: string; locations: number[] },
) {
  const all = content.split(/\s+/)
  const found = [...new Set(locations)].flatMap((at) => parts(all[at] ?? ''))
  const words = parts(typed)

  return words.length > 0 && words.every((word) => found.some((other) => isForm(word, other)))
}

function isForm(typed: string, found: string) {
  if (found.startsWith(typed)) return true
  const root = sharedStart(typed, found)

  return root >= SHORTEST_ROOT && typed.length + found.length - 2 * root <= ENDINGS
}

function sharedStart(one: string, other: string) {
  let length = 0
  while (length < one.length && one[length] === other[length]) length++

  return length
}
