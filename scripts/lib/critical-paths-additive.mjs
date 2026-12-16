// The statements of an additive migration (scripts/lib/critical-paths-sql.mjs): a whitelist, each
// statement already without comments and cut at its `;`. Whatever is not on it, or in doubt, is not
// additive. A table the file creates is new, so anything binds only it; on any other table a
// statement puts no new rule: no unique index, no expression or filter in an index, no check, no
// generated column and no reference to anything but a parent's `id`.

// A SQL name: bare, or quoted with `, " or [ ], optionally `schema.name`.
const IDENT = String.raw`(?:\x60[^\x60]*\x60|"[^"]*"|\[[^\]]*\]|[A-Za-z_][\w$]*)`
const NAME = `${IDENT}(?:\\.${IDENT})?`
const COLUMN = `${IDENT}(?: (?:ASC|DESC))?`

// Unconditional only: `IF NOT EXISTS` may meet an existing table, so it is never additive.
const CREATE_TABLE = new RegExp(`^CREATE TABLE (${NAME}) ?\\(`, 'i')
const CREATE_INDEX = new RegExp(
  `^CREATE (UNIQUE )?INDEX (?:IF NOT EXISTS )?${NAME} ON (${NAME})(.*)$`,
  'i',
)
const PLAIN_COLUMNS = new RegExp(`^ ?\\( ?${COLUMN}(?: ?, ?${COLUMN})* ?\\)$`, 'i')
const ADD_COLUMN = new RegExp(`^ALTER TABLE ${NAME} ADD (?:COLUMN )?${NAME}(?: |$)`, 'i')
const REFERENCE = new RegExp(
  `\\bREFERENCES (${NAME}) ?(?:\\( ?(${IDENT}(?: ?, ?${IDENT})*) ?\\))?`,
  'gi',
)
const QUOTED = /'(?:[^']|'')*'|"(?:[^"]|"")*"|`(?:[^`]|``)*`|\[[^\]]*\]/g
const COLUMN_RULE = /\b(?:CHECK|GENERATED|AS)\b/i

// A name as a comparable key: no quotes, lower case, a `main.` prefix dropped.
function nameKey(name) {
  const parts = (name.match(new RegExp(IDENT, 'g')) ?? []).map((part) =>
    (/^[`"[]/.test(part) ? part.slice(1, -1) : part).toLowerCase(),
  )
  return (parts[0] === 'main' && parts.length === 2 ? parts.slice(1) : parts).join('.')
}

// Whether every `REFERENCES` of a statement points to column `id` or to a table the file creates.
function referencesAreSafe(sql, created) {
  return [...sql.matchAll(REFERENCE)].every(([, parent, columns]) => {
    if (created.has(nameKey(parent))) return true
    return columns !== undefined && nameKey(columns) === 'id'
  })
}

// Whether the statements, a list of at least one, are all additive.
export function areAdditiveStatements(statements) {
  const created = new Set(
    statements
      .map((sql) => CREATE_TABLE.exec(sql)?.[1])
      .filter(Boolean)
      .map(nameKey),
  )
  return statements.every((sql) => {
    if (CREATE_TABLE.test(sql)) return referencesAreSafe(sql, created)
    const index = CREATE_INDEX.exec(sql)
    if (index) {
      const [, unique, table, rest] = index
      if (created.has(nameKey(table))) return true
      return !unique && PLAIN_COLUMNS.test(rest)
    }
    if (ADD_COLUMN.test(sql))
      return !COLUMN_RULE.test(sql.replace(QUOTED, "''")) && referencesAreSafe(sql, created)
    return false
  })
}
