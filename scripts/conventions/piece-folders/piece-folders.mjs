// One folder per piece (ADR-0106, docs/process/code-conventions.md "Layout"): rules 1, 3, 4 and 5 read
// from the paths alone. Rule 2 (a part with its own test gets its own folder) is left to review: a kind
// suffix (`verify-code.hook.ts`) and a part (`drawer.head.tsx`) are named alike.
import { readFileSync } from 'node:fs'
import { posix } from 'node:path'

const MAX_FILES = 12
// The roots the rules start from. A root keeps its own layout rule (srcLayoutErrors): only the
// folders below it are checked. The deepest matching folder is the root.
const ROOTS = [
  /^(?:apps|packages)\/[^/]+\/src$/,
  /^modules\/[^/]+\/src\/(?:domain|i18n|server\/use-cases|server\/db|app\/use-cases|app\/web)$/,
  /^scripts$/,
  /^(?:apps|modules)\/[^/]+\/e2e\/acceptance(?:\/(?:api|web))?$/,
]
// Roots whose first level is a domain: no-domain-internals lets another domain import only the files
// at a domain's root, so they sit there loose (ADR-0106 §3).
const DOMAIN_ROOT =
  /^(?:apps\/[^/]+\/src|modules\/[^/]+\/src\/(?:domain|server\/use-cases|app\/use-cases|app\/web))$/
// Roots where a lone file (a command, a scenario) may sit loose in its group folder.
const LOOSE_ROOT = /^(?:scripts|(?:apps|modules)\/[^/]+\/e2e\/acceptance(?:\/(?:api|web))?)$/
// Folders another check places (ADR-0106 §3), only where it places them: `_repo/` and `_api/` right
// below a domain or `_shared/` of a root the layer-folder rule reads, and `server/db/schema/`, whose
// names dependency-cruiser gives. Anywhere else such a folder follows the piece rules.
const LAYER_ROOT =
  /^(?:(?:apps|packages)\/[^/]+\/src|modules\/[^/]+\/src\/(?:server\/use-cases|app\/use-cases|domain|app\/web))$/
const isOwnRule = (dir, root) => {
  const below = dir.slice(root.length + 1)
  if (/^modules\/[^/]+\/src\/server\/db$/.test(root)) return /^schema(?:\/|$)/.test(below)

  return LAYER_ROOT.test(root) && /^[^/]+\/(?:_repo|_api)(?:\/|$)/.test(below)
}
// Zones not yet reorganized (N#616, PR 2): each one leaves the list as soon as it passes. A JSON list,
// so the mechanical-move verifier lets a move only shorten it.
export const PENDING = JSON.parse(
  readFileSync(new URL('./piece-folders.pending.json', import.meta.url), 'utf8'),
)

const isCodeFile = (path) => /\.(?:ts|tsx|mjs)$/.test(path) && !path.endsWith('.d.ts')
const isTestFile = (path) => /\.(?:test|int\.test)\.(?:ts|tsx|mjs)$|\.e2e\.ts$/.test(path)
const stemOf = (name) => name.split('.')[0]

function rootOf(path) {
  let best = null
  for (let dir = posix.dirname(path); dir !== '.'; dir = posix.dirname(dir))
    if (!best && ROOTS.some((root) => root.test(dir))) best = dir

  return best
}

// Every folder below a root, with its direct files and the number of files in its subtree.
function foldersOf(files) {
  const folders = new Map()
  const entry = (dir, root) => {
    if (!folders.has(dir)) folders.set(dir, { root, files: [], total: 0 })

    return folders.get(dir)
  }
  for (const path of files) {
    const root = rootOf(path)
    if (!root) continue
    const dir = posix.dirname(path)
    entry(dir, root).files.push(posix.basename(path))
    for (let up = dir; up !== root; up = posix.dirname(up)) entry(up, root).total++
  }

  return folders
}

// A file of folder D starts with D (rule 4), or is the group's entry `D-icons` (rule 1). In _shared/,
// and in a group folder of scripts/ or the e2e, a lone file (no other file of its stem) may sit loose
// (rule 3): a part used by several, a command or a scenario with nothing else of its own.
function nameWhy(file, { name, isGroup, ofStem }) {
  const stem = stemOf(file)
  if (ofStem(file) > 1)
    return `${ofStem(file)} files of the piece "${stem}": give them their folder ${stem}/`
  if (isGroup)
    return `a group folder holds only piece folders, _shared/ and its entry ${name}.ts; move it to the folder of its piece, or to _shared/`

  return `inside ${name}/ every file starts with "${name}."; move it to the folder of its piece, or to _shared/`
}

// A group folder (no test of its own, piece folders inside) holds only those, _shared/ and its entry
// `D.ts` or `D-icons.tsx` (rule 1).
function nameErrors(dir, { root, files, hasPieces }) {
  const name = posix.basename(dir)
  const code = files.filter(isCodeFile)
  const named = (file) =>
    name !== '_shared' && (file.startsWith(`${name}.`) || file.startsWith(`${name}-icons.`))
  const ofStem = (file) => code.filter((other) => stemOf(other) === stemOf(file)).length
  const isPiece = code.some((file) => named(file) && isTestFile(file))
  const mayBeLoose = name === '_shared' || (LOOSE_ROOT.test(root) && !isPiece)
  const isGroup = hasPieces && !isPiece && name !== '_shared' && dir !== root
  const isEntry = (file) =>
    file.split('.').length === 2 && [name, `${name}-icons`].includes(stemOf(file))
  const isAllowed = (file) => {
    if (dir === root) return !LOOSE_ROOT.test(root) || ofStem(file) === 1
    if (isGroup) return isEntry(file) || (mayBeLoose && ofStem(file) === 1)

    return named(file) || (mayBeLoose && ofStem(file) === 1)
  }

  return code
    .filter((file) => !isAllowed(file))
    .map((file) => `${dir}/${file}: ${nameWhy(file, { name, isGroup, ofStem })}`)
}

// A use case of app/use-cases mirrors its folder in server/use-cases (ADR-0098), even with one file.
const mirrors = (dir, folders) =>
  /^modules\/[^/]+\/src\/app\/use-cases\//.test(dir) &&
  folders.has(dir.replace('/app/use-cases/', '/server/use-cases/'))

function folderErrors(dir, { folder, folders }) {
  const { root, files, total } = folder
  const name = posix.basename(dir)
  const isDomain = DOMAIN_ROOT.test(root) && posix.dirname(dir) === root && name !== '_shared'
  const errors = []
  if (name.endsWith('-parts'))
    errors.push(`${dir}/: no -parts folders; its files go into their piece's folder`)
  if (total === 1 && !name.startsWith('_') && !isDomain && !mirrors(dir, folders))
    errors.push(`${dir}/: a folder for a single file; the file goes into the folder that uses it`)
  const hasPieces = [...folders.keys()].some(
    (other) => posix.dirname(other) === dir && !posix.basename(other).startsWith('_'),
  )
  if (!isDomain) errors.push(...nameErrors(dir, { ...folder, hasPieces }))
  const count = files.filter(isCodeFile).length
  if (dir !== root && count > MAX_FILES)
    errors.push(
      `${dir}/: ${count} code files with its tests, more than ${MAX_FILES}; split it into two pieces`,
    )

  return errors
}

export function pieceFolderErrors(files, { pending = PENDING } = {}) {
  const folders = foldersOf(files)
  const all = [...folders]
    .filter(([dir, { root }]) => !isOwnRule(dir, root))
    .flatMap(([dir, folder]) => folderErrors(dir, { folder, folders }))
  const inZone = (error, zone) => error.startsWith(`${zone}/`)
  // A zone with no file in the list (a test's fixture) is not judged.
  const fixed = pending
    .filter((zone) => files.some((path) => inZone(path, zone)))
    .filter((zone) => !all.some((error) => inZone(error, zone)))
    .map(
      (zone) =>
        `${zone}/: passes the piece folder rules; remove it from piece-folders.pending.json`,
    )

  return [...all.filter((error) => !pending.some((zone) => inZone(error, zone))), ...fixed]
}
