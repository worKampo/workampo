// The ADR header rule: frontmatter `status` and `date`, and the index row that agrees with them.
const ADR_DIR = 'docs/adr'
const ADR_INDEX = `${ADR_DIR}/README.md`
// The superseded ADRs live in their own folder, with their own index (ADR README, "Consolidating").
const ARCHIVE_DIR = `${ADR_DIR}/archive`
const ARCHIVE_INDEX = `${ARCHIVE_DIR}/README.md`
const ADR_FILE = /^docs\/adr\/(archive\/)?(\d{4})-[^/]+\.md$/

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

/** Rule: an ADR has `status` and `date` in its frontmatter, and the index row starts with that status; a superseded ADR is in the archive and only a superseded one. */
export function adrHeader(doc, { read }) {
  const file = doc.path.match(ADR_FILE)
  if (!file) return []
  const archived = Boolean(file[1])
  const number = file[2]
  const index = archived ? ARCHIVE_INDEX : ADR_INDEX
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
  const superseded = /^superseded by /.test(fields.status ?? '')
  if (archived && ADR_STATUS.test(fields.status ?? '') && !superseded)
    problems.push({
      line: 1,
      message: `ADR-${number} is in ${ARCHIVE_DIR}/ but its status is "${fields.status}", not superseded by ADR-NNNN`,
    })
  // A superseded ADR outside the archive is reported once, by its placement, not again by its index row.
  if (!archived && superseded)
    return [
      ...problems,
      {
        line: 1,
        message: `ADR-${number} is superseded: move it to ${ARCHIVE_DIR}/ and its row to the archive index`,
      },
    ]
  if (archived && indexStatuses(read(ADR_INDEX) ?? '').has(number))
    problems.push({
      line: 1,
      message: `ADR-${number} is archived but still has a row in ${ADR_INDEX}`,
    })
  const indexed = indexStatuses(read(index) ?? '').get(number)
  if (indexed === undefined)
    problems.push({ line: 1, message: `ADR-${number} has no row in ${index}` })
  else if (
    ADR_STATUS.test(fields.status ?? '') &&
    !new RegExp(`^${fields.status}\\b`).test(indexed)
  )
    problems.push({
      line: 1,
      message: `status "${fields.status}" but ${index} says "${indexed}"`,
    })
  return problems
}
