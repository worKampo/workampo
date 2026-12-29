// How a plural goes back to its singular in each language of the guides, with the accents already out. Any other
// form of a word looks the same as another word that only starts alike: «pulsa» for `pulso`, or the Catalan «accés»
// for the Spanish `acceso`.
const PLURALS: Record<string, [ending: RegExp, singular: string][]> = {
  es: [
    [/s$/, ''],
    [/es$/, ''],
    [/ces$/, 'z'],
  ],
  ca: [
    [/(?<!a)s$/, ''],
    [/es$/, 'a'],
    [/gues$/, 'ga'],
    [/ques$/, 'ca'],
    [/ssos$/, 's'],
  ],
  en: [
    [/s$/, ''],
    [/es$/, ''],
    [/ies$/, 'y'],
  ],
}
const SHORTEST_SINGULAR = 3

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const parts = (text: string) => plain(text).match(/[\p{L}\p{N}]+/gu) ?? []

/**
 * Whether a guide the search engine gives has every word typed. For a word no guide has, the engine settles for
 * its beginning («el» for `elefante`), so what it says it found is compared with what was typed.
 */
export function hasEveryWord(
  { typed, lang }: { typed: string; lang: string },
  { content, locations }: { content: string; locations: number[] },
) {
  const all = content.split(/\s+/)
  const found = [...new Set(locations)].flatMap((at) => parts(all[at] ?? ''))
  const words = parts(typed)

  return (
    words.length > 0 &&
    words.every((word) => found.some((other) => isSameWord({ typed: word, found: other, lang })))
  )
}

/** One has to be the singular of the other: «loss» and «loses» only share what is left without their endings. */
function isSameWord({ typed, found, lang }: { typed: string; found: string; lang: string }) {
  return (
    found.startsWith(typed) ||
    singularsOf(typed, lang).includes(found) ||
    singularsOf(found, lang).includes(typed)
  )
}

/** What a word could be the plural of. */
function singularsOf(word: string, lang: string) {
  return (PLURALS[lang] ?? [])
    .filter(([ending]) => ending.test(word))
    .map(([ending, singular]) => word.replace(ending, singular))
    .filter((singular) => singular.length >= SHORTEST_SINGULAR)
}
