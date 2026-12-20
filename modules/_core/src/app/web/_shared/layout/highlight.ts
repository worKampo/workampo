const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/ς/g, 'σ')

export type Match = { before: string; hit: string; after: string }

// Where a search text falls in a name, ignoring case and accents like the list's search does: the name cut in
// the text before the first match, the match as written, and the rest. Null when there is nothing to mark.
export function splitMatch(text: string, query: string): Match | null {
  const wanted = plain(query.trim())
  if (!wanted) return null
  const chars = Array.from(text)
  const origin: number[] = []
  chars.forEach((char, index) => {
    for (let i = 0; i < plain(char).length; i++) origin.push(index)
  })
  // The whole name is folded like the query, so a rule that depends on the neighbours (a final sigma) agrees; the
  // positions come from the characters' own lengths, and the name folded char by char stands in if they disagree.
  const whole = plain(text)
  const folded = whole.length === origin.length ? whole : chars.map(plain).join('')
  const start = folded.indexOf(wanted)
  if (start < 0) return null
  const first = origin[start] as number
  const last = origin[start + wanted.length - 1] as number

  return {
    before: chars.slice(0, first).join(''),
    hit: chars.slice(first, last + 1).join(''),
    after: chars.slice(last + 1).join(''),
  }
}
