// SQL for the critical paths (scripts/lib/critical-paths.mjs): a migration's text without its
// comments, cut into statements, and whether a file of a migrations folder is an additive piece
// (it only creates tables and indexes or adds columns, so it never touches data).
export const SQL = /\.sql$/

// Where each quote of SQL closes: '' and "" escape their quote, `` likewise, [ ] has no escape.
const CLOSE = { "'": "'", '"': '"', '`': '`', '[': ']' }

// A SQL text with its `--` and `/* */` comments outside quotes dropped and its spacing outside
// quotes made one space; a quote keeps its text as it is, spacing included. Null when a quote or a
// block comment never closes. With `split`, a list of statements, cut at each `;` outside quotes
// (the `;` itself dropped); otherwise one text.
export function sqlTokens(text, split = false) {
  const statements = []
  let out = ''
  let space = false
  // Code goes out after one space for any run of spacing and comments before it, none at the start.
  const emit = (code) => {
    out += (space && out ? ' ' : '') + code
    space = false
  }
  let i = 0
  while (i < text.length) {
    const char = text[i]
    const close = CLOSE[char]
    if (close) {
      let end = text.indexOf(close, i + 1)
      while (end >= 0 && close !== ']' && text[end + 1] === close)
        end = text.indexOf(close, end + 2)
      if (end < 0) return null
      emit(text.slice(i, end + 1))
      i = end + 1
    } else if (text.startsWith('--', i)) {
      const end = text.indexOf('\n', i)
      space = true
      i = end < 0 ? text.length : end
    } else if (text.startsWith('/*', i)) {
      const end = text.indexOf('*/', i + 2)
      if (end < 0) return null
      space = true
      i = end + 2
    } else if (split && char === ';') {
      statements.push(out)
      out = ''
      space = false
      i++
    } else {
      if (/\s/.test(char)) space = true
      else emit(char)
      i++
    }
  }
  return split ? [...statements, out].filter(Boolean) : [out]
}

// A SQL name: bare, or quoted with `, " or [ ], optionally `schema.name`.
const IDENT = String.raw`(?:\x60[^\x60]*\x60|"[^"]*"|\[[^\]]*\]|[A-Za-z_][\w$]*)`
const NAME = `${IDENT}(?:\\.${IDENT})?`
const ADDITIVE_STATEMENTS = [
  `CREATE TABLE (?:IF NOT EXISTS )?${NAME} ?\\(`,
  `CREATE (?:UNIQUE )?INDEX (?:IF NOT EXISTS )?${NAME} ON ${NAME} ?\\(`,
  `ALTER TABLE ${NAME} ADD (?:COLUMN )?${NAME}(?: |$)`,
].map((source) => new RegExp(`^${source}`, 'i'))

// Whether a migration's SQL only adds: every statement creates a table or an index or adds a
// column, so it never touches the data. Anything else, or SQL that does not scan, is not.
function isAdditiveSql(text) {
  const statements = sqlTokens(text, true)
  return !!statements && statements.every((sql) => ADDITIVE_STATEMENTS.some((re) => re.test(sql)))
}

// Drizzle-kit's snapshots and journal: wrangler applies only the `.sql` files of the migrations.
const MIGRATION_META = /(^|\/)meta\/.+\.json$/i

// Whether a file of a migrations folder is an additive piece: an added .sql that only adds (when no
// .sql is deleted in the diff: a rename shows as one deleted and one added file, and the added one
// may hold more than the old), or a meta .json. Anything else, a side we could not read among it, no.
export function isAdditivePiece({ file, sides, deletedSql }) {
  if (!sides) return false
  if (MIGRATION_META.test(file)) return true
  return (
    SQL.test(file) &&
    sides.before == null &&
    sides.after != null &&
    !deletedSql &&
    isAdditiveSql(sides.after)
  )
}
