// Headers, one table per migration and contractions behind `-- contract:` (ADR-0033).
//   node scripts/db/lint-migrations/lint-migrations.mjs
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parse } from 'yaml'
import { main, ROOT } from '../_shared/d1.mjs'

export const EXCEPTION = 'ADR-0033 exception'
export const RESTART = 'ADR-0033 restart'
const TICKET = /^-- ticket: #(\d+)\s*$/
const CONTRACT = /^-- contract: (#\d+|ADR-0033 exception)\s*$/
// SQLite quotes an identifier with backticks, double quotes or brackets; a schema may precede it.
const IDENT = '(?:`[^`]+`|"[^"]+"|\\[[^\\]]+\\]|\\w+)'
const NAME = `(?:${IDENT}\\.)?(${IDENT})`
const INDEX_ON = `INDEX\\s+(?:IF\\s+NOT\\s+EXISTS\\s+)?(?:${IDENT}\\.)?${IDENT}\\s+ON\\s+${NAME}`
const TABLE_STATEMENTS = [
  `CREATE\\s+TABLE\\s+(?:IF\\s+NOT\\s+EXISTS\\s+)?${NAME}`,
  `ALTER\\s+TABLE\\s+${NAME}`,
  `DROP\\s+TABLE\\s+(?:IF\\s+EXISTS\\s+)?${NAME}`,
  `CREATE\\s+(?:UNIQUE\\s+)?${INDEX_ON}`,
  `(?:INSERT(?:\\s+OR\\s+\\w+)?|REPLACE)\\s+INTO\\s+${NAME}`,
  // Anchored to a statement start or a `WITH` clause's end: a foreign key's `ON UPDATE` is not one.
  `(?:^|;|\\))\\s*UPDATE\\s+(?:OR\\s+\\w+\\s+)?${NAME}`,
  `DELETE\\s+FROM\\s+${NAME}`,
].map((source) => new RegExp(source, 'gim'))
// Read with identifiers masked, so a column named `rename` is no keyword. SQLite's
// `ALTER TABLE t DROP c` needs no COLUMN keyword.
const CONTRACTIONS = [/\bDROP\s+TABLE\b/i, /\bALTER\s+TABLE\s+\S+\s+DROP\b/i, /\bRENAME\b/i]
const QUOTED = /`[^`]+`|"[^"]+"|\[[^\]]+\]/g
const REBUILD = /__new_\w/
// Comments and string literals never count as statements; a quoted identifier is kept whole, so
// `"users--archive"` is no comment.
const NOT_SQL =
  /(`(?:[^`]|``)*`|"(?:[^"]|"")*"|\[[^\]]*\])|\/\*[\s\S]*?\*\/|--[^\n]*|'(?:[^']|'')*'/g
const UNIQUE_INDEX = new RegExp(`CREATE\\s+UNIQUE\\s+${INDEX_ON}`, 'gi')
// `IF NOT EXISTS` may meet an existing table: only an unconditional create makes it new.
const CREATE_TABLE = new RegExp(`CREATE\\s+TABLE\\s+(?!IF\\s+NOT\\s+EXISTS\\b)${NAME}`, 'gi')
const RENAME_TABLE = new RegExp(`ALTER\\s+TABLE\\s+${NAME}\\s+RENAME\\s+TO\\s+${NAME}`, 'gi')

// Drizzle rebuilds a table through `__new_<table>`: still that table.
const table = (name) => name.replace(/^[`"[]|[`"\]]$/g, '').replace(/^__new_/, '')
const namesOf = (regex, sql) => [...sql.matchAll(regex)].map((match) => table(match[1]))

// Only its marker grants it: every Update names its own ticket, so a bare "ticket N" would not do.
const granted = (marker) => (adr0033, ticket) => {
  const updates = adr0033.split(/^## /m).find((section) => /^Updates\s*\n/.test(section))
  return updates !== undefined && new RegExp(`${marker}: ticket ${ticket}\\b`).test(updates)
}

export const exceptionGranted = granted(EXCEPTION)

const restartMarked = granted(RESTART)

/** Whether this ticket may delete the migrations and write them again: its marker, and no customers. */
export const restartGranted = ({ adr0033, project }, ticket) =>
  parse(project)?.customers === false && restartMarked(adr0033, ticket)

// The comment lines before the first statement; blank lines may separate them.
export function headersOf(text) {
  const lines = text.split('\n')
  const firstStatement = lines.findIndex((line) => line.trim() && !line.startsWith('--'))
  return firstStatement === -1 ? lines : lines.slice(0, firstStatement)
}

function lintOne({ text }, adr0033) {
  const lines = text.split('\n')
  const headers = headersOf(text)
  const sql = text.replace(NOT_SQL, (match, quoted) => {
    if (quoted) return match
    return match.startsWith("'") ? "''" : ' '
  })
  const errors = []

  const ticket = TICKET.exec(lines[0])?.[1]
  if (!ticket) errors.push('the first line must be "-- ticket: #<issue>"')

  // A renamed table is still the one table: its new name maps back to the old one.
  const renamed = new Map(
    [...sql.matchAll(RENAME_TABLE)].map(([, from, to]) => [table(to), table(from)]),
  )
  const tables = new Set(
    TABLE_STATEMENTS.flatMap((regex) => namesOf(regex, sql)).map(
      (name) => renamed.get(name) ?? name,
    ),
  )
  if (tables.size > 1) errors.push(`one table per migration, found ${[...tables].join(', ')}`)

  const created = new Set(namesOf(CREATE_TABLE, sql))
  const contracts =
    REBUILD.test(sql) ||
    CONTRACTIONS.some((regex) => regex.test(sql.replace(QUOTED, 'x'))) ||
    namesOf(UNIQUE_INDEX, sql).some((name) => !created.has(name))

  const contractLines = headers.filter((line) => line.startsWith('-- contract:'))
  const contract = contractLines.length === 1 ? CONTRACT.exec(contractLines[0])?.[1] : undefined
  if (contractLines.length && !contract)
    errors.push(`one "-- contract: #<Migrate issue>" or "-- contract: ${EXCEPTION}" header`)
  else if (contracts && !contract)
    errors.push('a contraction needs "-- contract: #<issue of the Migrate step>" (ADR-0033)')
  else if (contract && !contracts) errors.push('"-- contract:" on a migration with no contraction')
  else if (contract === EXCEPTION && ticket && !exceptionGranted(adr0033, ticket))
    errors.push(`the exception needs "${EXCEPTION}: ticket ${ticket}" in the Updates of ADR-0033`)

  return errors
}

export function lintMigrations(migrations, adr0033) {
  return migrations.flatMap((migration) =>
    lintOne(migration, adr0033).map((error) => `${migration.kind}.d1/${migration.file}: ${error}`),
  )
}

function readMigrations() {
  return ['global', 'shard'].flatMap((kind) => {
    const dir = join(ROOT, 'packages', 'db', 'migrations', `${kind}.d1`)
    return readdirSync(dir)
      .filter((file) => file.endsWith('.sql'))
      .sort()
      .map((file) => ({ kind, file, text: readFileSync(join(dir, file), 'utf8') }))
  })
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await main(() => {
    const adr = readFileSync(
      join(ROOT, 'docs', 'adr', '0033-expand-contract-migrations.md'),
      'utf8',
    )
    const errors = lintMigrations(readMigrations(), adr)
    if (errors.length) throw new Error(errors.join('\n'))
    console.log('Migrations ok.')
  })
