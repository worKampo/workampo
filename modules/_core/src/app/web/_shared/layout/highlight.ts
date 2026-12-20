const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()

export type Match = { before: string; hit: string; after: string }

// Where a search text falls in a name, ignoring case and accents like the list's search does: the name cut in
// the text before the first match, the match as written, and the rest. Null when there is nothing to mark.
export function splitMatch(text: string, query: string): Match | null {
  const wanted = plain(query.trim())
  if (!wanted) return null
  const chars = Array.from(text)
  let folded = ''
  const origin: number[] = []
  chars.forEach((char, index) => {
    const part = plain(char)
    folded += part
    for (let i = 0; i < part.length; i++) origin.push(index)
  })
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
