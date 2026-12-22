// The pieces of a D1 migrations diff that the `no-customers: level 2 if additive` tag of
// scripts/lib/critical-paths/critical-paths.mjs lowers to level 2: an added `.sql` directly in a
// `packages/db/migrations/<name>.d1/` folder whose added migrations SQLite judges additive over that
// folder at the merge base, and drizzle-kit's `meta/*.json` of such a folder when every `.sql` of
// the diff is one of those. Anything that cannot be judged is not a piece (fail closed).
import { areAdditiveMigrations } from './critical-paths-additive/critical-paths-additive.mjs'

// A regular file in git: a symlink or a submodule is read by its text, not by what it points to.
const REGULAR = new Set(['100644', '100755'])
const ANY_SQL = /\.sql$/i
const MIGRATION = /^(packages\/db\/migrations\/[^/]+\.d1)\/[^/]+\.sql$/
const META = /^(packages\/db\/migrations\/[^/]+\.d1)\/meta\/[^/]+\.json$/

const isRegular = (sides) => REGULAR.has(sides?.mode)
const isAdded = (sides) => sides?.before == null && typeof sides?.after === 'string'

// `read`: the changed files that count, `{ file, sides }`, sides null when they could not be read.
// `filesAtBase(folder)`: `{ path, mode, text }` of every file directly in that folder at the merge
// base. Gives `(file, sides) => boolean`, true for an additive piece; each base folder is read once,
// and only for a folder with an added `.sql`.
export function additivePieces({ read, filesAtBase }) {
  const sqls = read.filter(({ file }) => ANY_SQL.test(file))
  // A deleted `.sql` can make the added one a rename, a modified one changes what already ran, and
  // a side that cannot be read can be either: no `.sql` of the diff is judged then.
  const onlyAdded = sqls.every(({ sides }) => sides && isAdded(sides))
  const folders = new Map()
  const folderIsAdditive = (folder) => {
    if (!folders.has(folder)) {
      let additive = false
      try {
        additive = judgeFolder({ folder, sqls, filesAtBase })
      } catch {
        // A base folder that cannot be read, or anything else that throws, is not additive.
      }
      folders.set(folder, additive)
    }
    return folders.get(folder)
  }
  const isSqlPiece = (file, sides) => {
    const folder = file.match(MIGRATION)?.[1]
    return !!folder && onlyAdded && isRegular(sides) && isAdded(sides) && folderIsAdditive(folder)
  }
  return (file, sides) => {
    try {
      if (MIGRATION.test(file)) return isSqlPiece(file, sides)
      const folder = file.match(META)?.[1]
      return (
        !!folder &&
        isRegular(sides) &&
        folderIsAdditive(folder) &&
        sqls.every(({ file: sql, sides: sqlSides }) => isSqlPiece(sql, sqlSides))
      )
    } catch {
      return false
    }
  }
}

// Whether the `.sql` files the diff adds to one folder are additive as one unit: at least one, every
// one a regular file named as wrangler reads it, every `.sql` of the folder at the merge base a
// regular file with its text, and SQLite says so.
function judgeFolder({ folder, sqls, filesAtBase }) {
  const inFolder = sqls.filter(
    ({ file }) => file.startsWith(`${folder}/`) && !file.slice(folder.length + 1).includes('/'),
  )
  if (!inFolder.length) return false
  if (
    !inFolder.every(({ file, sides }) => MIGRATION.test(file) && isRegular(sides) && isAdded(sides))
  )
    return false
  if (typeof filesAtBase !== 'function') return false
  const listed = filesAtBase(folder)
  if (!Array.isArray(listed)) return false
  const base = []
  for (const entry of listed) {
    if (!entry || typeof entry.path !== 'string') return false
    if (!ANY_SQL.test(entry.path)) continue
    if (!MIGRATION.test(entry.path) || !entry.path.startsWith(`${folder}/`)) return false
    if (!REGULAR.has(entry.mode) || typeof entry.text !== 'string') return false
    base.push({ path: entry.path, text: entry.text })
  }
  const added = inFolder.map(({ file, sides }) => ({ path: file, text: sides.after }))
  return areAdditiveMigrations({ base, added }) === true
}
