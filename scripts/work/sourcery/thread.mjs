// `pnpm work review`: the severity and title of a Sourcery thread, from its first visible line:
// "**<icon> Medium · <title>**". Nothing else of its comment is read.
const TITLE_MAX = 160
const FIRST = /^\*\*[^A-Za-z*]*(Critical|High|Medium|Low)\s*·\s*(.+?)\*\*$/

export function sourceryFinding(lines) {
  const found = lines[0]?.match(FIRST)
  if (!found) return null
  const title = found[2].trim()

  return {
    severity: found[1],
    title: title.length > TITLE_MAX ? `${title.slice(0, TITLE_MAX - 1)}…` : title,
  }
}
