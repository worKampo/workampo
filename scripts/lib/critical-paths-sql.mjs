// SQL for the critical paths (scripts/lib/critical-paths.mjs): a migration's text without its
// comments, cut into statements, and whether a file of a migrations folder is an additive piece
// (it only creates tables and indexes or adds columns: it never touches data and puts no new rule on
// an existing table either).
import { areAdditiveStatements } from './critical-paths-additive.mjs'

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

const QUOTED = /'(?:[^']|'')*'|"(?:[^"]|"")*"|`(?:[^`]|``)*`|\[[^\]]*\]/g

// Whether a text holds a control character other than tab, LF and CR (NUL and DEL included).
function hasControlChar(text) {
  return [...text].some((char) => {
    const code = char.charCodeAt(0)
    return (code < 32 && code !== 9 && code !== 10 && code !== 13) || code === 127
  })
}

// Whether a migration's SQL only adds: it holds at least one statement and every one is on the
// whitelist of critical-paths-additive.mjs, so it never touches data and puts no new rule on an
// existing table either. Anything else is not: SQL that does not scan; wrangler's `BEGIN
// TRANSACTION` or `COMMIT` anywhere in the text (it deletes them before splitting, even in comments
// and quotes); a NUL or other control character; and a parameter or TCL variable prefix
// (`$ @ : # ?`) outside quotes, which can swallow a quote.
function isAdditiveSql(text) {
  if (/BEGIN TRANSACTION|COMMIT/i.test(text) || hasControlChar(text)) return false
  const statements = sqlTokens(text, true)
  if (!statements?.length) return false
  if (statements.some((sql) => /[$@:#?]/.test(sql.replace(QUOTED, "''")))) return false
  return areAdditiveStatements(statements)
}

const REGULAR_MODE = /^100(644|755)$/

// Drizzle-kit's snapshots and journal: wrangler applies only the `.sql` files of the migrations.
const MIGRATION_META = /(^|\/)meta\/.+\.json$/i

// Whether a file of a migrations folder is an additive piece: an added .sql that only adds (when no
// .sql is deleted in the diff: a rename shows as one deleted and one added file, and the added one
// may hold more than the old), or a meta .json. Either must be a regular file in git at the head
// (mode 100644 or 100755): a symlink or a submodule is read by its target text, not by what it
// points to. Anything else, a side or a mode we could not read among it, no.
export function isAdditivePiece({ file, sides, deletedSql }) {
  if (!sides || !REGULAR_MODE.test(sides.mode ?? '')) return false
  if (MIGRATION_META.test(file)) return true
  return (
    SQL.test(file) &&
    sides.before == null &&
    sides.after != null &&
    !deletedSql &&
    isAdditiveSql(sides.after)
  )
}
