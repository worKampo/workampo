// The ADR header rule: frontmatter `status` and `date`, and the index row that agrees with them.
const ADR_DIR = 'docs/adr'
const ADR_INDEX = `${ADR_DIR}/README.md`
const ADR_FILE = /^docs\/adr\/(\d{4})-[^/]+\.md$/

// The values ADR_INDEX allows in `status:`; "superseded by" names the ADR that replaces it.
const ADR_STATUS = /^(proposed|accepted|superseded by ADR-\d{4})$/
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/
// A real calendar day: 2026-02-31 rolls over to March, so the round trip differs.
const isDate = (text) =>
  ISO_DATE.test(text) && new Date(`${text}T00:00:00Z`).toISOString().startsWith(text)

/** The `key: value` pairs of a file's frontmatter, or null when it has none. */
export function frontmatter(text) {
  const lines = text.split(/\r?\n/)
  if (lines[0] !== '---') return null
  const end = lines.indexOf('---', 1)
  if (end < 0) return null
  const fields = {}
  for (const line of lines.slice(1, end)) {
    const field = line.match(/^([a-z]+):\s*(.*?)\s*$/)
    if (field) fields[field[1]] = field[2]
  }
  return fields
}

/** The Status cell of each ADR in the index, by its 4-digit number. */
export function indexStatuses(indexText) {
  const statuses = new Map()
  for (const line of indexText.split(/\r?\n/)) {
    const row = line.match(/^\|\s*\[ADR-(\d{4})\]\([^)]*\)\s*\|.*\|\s*([^|]*?)\s*\|\s*$/)
    if (row) statuses.set(row[1], row[2])
  }
  return statuses
}

/** Rule: an ADR has `status` and `date` in its frontmatter, and the index row starts with that status. */
export function adrHeader(doc, { read }) {
  const number = doc.path.match(ADR_FILE)?.[1]
  if (!number) return []
  const fields = frontmatter(doc.text)
  if (!fields) return [{ line: 1, message: 'ADR without frontmatter (status, date)' }]
  const problems = []
  if (!ADR_STATUS.test(fields.status ?? ''))
    problems.push({
      line: 1,
      message: `ADR status "${fields.status ?? ''}" is not proposed, accepted or superseded by ADR-NNNN`,
    })
  if (!isDate(fields.date ?? ''))
    problems.push({ line: 1, message: `ADR date "${fields.date ?? ''}" is not YYYY-MM-DD` })
  const indexed = indexStatuses(read(ADR_INDEX)).get(number)
  if (indexed === undefined)
    problems.push({ line: 1, message: `ADR-${number} has no row in ${ADR_INDEX}` })
  else if (
    ADR_STATUS.test(fields.status ?? '') &&
    !new RegExp(`^${fields.status}\\b`).test(indexed)
  )
    problems.push({
      line: 1,
      message: `status "${fields.status}" but ${ADR_INDEX} says "${indexed}"`,
    })
  return problems
}
