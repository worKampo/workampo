// The critical paths of docs/procedures/critical-paths.md in two levels, and whether a changed file
// counts: one whose base and head contents are equal once the comments, blank lines and spacing of
// its language are dropped does not. Level 1 (the critical product) needs size:L, or in the
// no-customers mode the reviewer's security pass and the person's merge; level 2 (harness and
// infrastructure) takes any size and needs the reviewer's security pass. In that mode a level 1
// entry that carries the `no-customers: level 2` tag counts at level 2, only for the file its glob
// names exactly, not for the stem siblings the stem rule widens it to; one that carries
// `no-customers: level 2 if additive` counts at level 2 only for the additive pieces of a
// migrations diff (scripts/lib/critical-paths/critical-paths.migrations.mjs).
import { matchesGlob } from 'node:path/posix'
import ts from 'typescript'
import { additivePieces } from './critical-paths.migrations.mjs'
import { SQL, sqlTokens } from './critical-paths.sql.mjs'

export const CRITICAL_PATHS_FILE = 'docs/procedures/critical-paths.md'

// `- `glob`` lines; the level is that of the last `## Level N` heading. Any other `## ` heading, or
// none yet, gives level 1, the strict one. A second backticked tag right after the glob, exactly
// `no-customers: level 2` or `no-customers: level 2 if additive`, adds `noCustomers` with that
// level text to the entry; any other text in that place is not a tag.
export function parseCriticalPaths(text) {
  const paths = []
  let level = 1
  for (const line of (text ?? '').split('\n')) {
    const heading = line.match(/^## (.*)$/)
    if (heading) level = Number(heading[1].match(/^Level ([12])\b/)?.[1] ?? 1)
    const entry = line.match(/^- `([^`]+)`(?: `no-customers: (level 2(?: if additive)?)`)?/)
    if (entry) paths.push({ glob: entry[1], level, ...(entry[2] && { noCustomers: entry[2] }) })
  }
  return paths
}

// Whether a repo path matches a glob as a Windows checkout sees it: case does not matter, and `*`
// and `**` take a segment that starts with a dot as any other.
export function matchesPath(file, glob) {
  const plain = (text) => text.toLowerCase().replace(/(^|\/)\./g, '$1\u00b7')
  return matchesGlob(plain(file), plain(glob))
}

// The script extensions a glob naming one file is widened to.
const SCRIPT = /\.(?:tsx|ts|jsx|js|mts|mjs|cts|cjs|json)$/i
const INDEX = /\/index\.(?:tsx|ts|jsx|js|mts|mjs|cts|cjs|json)$/i

// Whether a file matches a glob, or, for a glob that names a script file, is its stem with no
// extension or another script extension, or an `index` script in a folder of that stem: a sibling
// with the same stem can be resolved instead of the listed file.
function matchesEntry(file, glob) {
  if (matchesPath(file, glob)) return true
  const ext = glob.match(SCRIPT)?.[0]
  if (!ext) return false
  const stripped = [SCRIPT, INDEX]
    .filter((end) => end.test(file))
    .map((end) => file.replace(end, ''))
  const stems = [file, ...stripped]
  return stems.some((stem) => matchesPath(`${stem}${ext}`, glob))
}

// The level an entry gives a file. `additive` (a function, given only in the no-customers mode)
// says whether the file is an additive piece of a migration. There a level 1 entry's tag lowers it
// to 2 for a file that matches its glob exactly, `level 2 if additive` only for an additive piece; a
// stem sibling keeps the heading's level, since it can be what a loader resolves instead of the
// listed file. The tag changes only its own entry.
function entryLevel({ file, entry: { level, noCustomers: tag, glob }, additive }) {
  if (!additive || level !== 1 || !matchesPath(file, glob)) return level
  if (tag === 'level 2') return 2
  return tag === 'level 2 if additive' && additive() ? 2 : level
}

// 1 or 2, the strictest level whose glob matches; 0 outside every critical path.
function strictestLevel({ file, paths, additive }) {
  const levels = paths
    .filter(({ glob }) => matchesEntry(file, glob))
    .map((entry) => entryLevel({ file, entry, additive }))
  return levels.length ? Math.min(...levels) : 0
}

export function levelOf(file, paths) {
  return strictestLevel({ file, paths })
}

const JS = /\.(?:[cm]?[jt]sx?|jsonc?)$/
const { FirstJSDocNode, LastJSDocNode, JsxText } = ts.SyntaxKind
// Comments a tool reads: tree-shaking marks, TypeScript and lint directives, bundler hints, and
// TypeScript's triple-slash directives (`/// <reference …>`, `/// <amd-…>`).
const DIRECTIVE =
  /@__|#__|@ts-|@jsx|biome-ignore|eslint-|vite-ignore|webpackIgnore|@vite|^\/\/\/\s*<(?:reference\b|amd-)/
const printer = ts.createPrinter({ removeComments: true })

// A JS, TS or JSON text with no comment, as a list to compare: its tokens, the parser's leaves, so a
// `//` or a `*` inside a template, a regular expression or JSX text stays code; and for JS and TS the
// printer's text with its spacing made one space, so a comment that moves a line break the parser
// reads (ASI) counts while layout does not. A shebang is code; each directive comment stays, with
// the index of the token it precedes. Null when the text does not parse.
function jsTokens(file, text) {
  const json = /\.jsonc?$/.test(file)
  const kind = json ? ts.ScriptKind.JSON : undefined
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, kind)
  if (source.parseDiagnostics.length) return null
  const tokens = []
  const directives = []
  const visit = (node) => {
    if (node.kind >= FirstJSDocNode && node.kind <= LastJSDocNode) return
    const children = node.getChildren(source)
    if (children.length) return children.forEach(visit)
    // The trivia before each leaf hold every comment (those before its first line break are, for
    // TypeScript, the previous token's trailing ones); JSX text has none, a `//` in it is text.
    // At the start of the file both give the same ones: each is taken once, by where it starts.
    const comments = new Map()
    if (node.kind !== JsxText)
      for (const ranges of [ts.getTrailingCommentRanges, ts.getLeadingCommentRanges])
        for (const { pos, end } of ranges(text, node.pos) ?? [])
          comments.set(pos, text.slice(pos, end))
    for (const comment of comments.values())
      if (DIRECTIVE.test(comment)) directives.push(`directive ${tokens.length} ${comment}`)
    const token = node.getText(source)
    if (token) tokens.push(`${node.kind} ${token}`)
  }
  visit(source)
  const shebang = text.startsWith('#!') ? [text.split('\n')[0].trim()] : []
  const printed = json ? [] : [printer.printFile(source).replace(/\s+/g, ' ')]
  return [...shebang, ...tokens, ...printed, ...directives]
}

// Strict JSON has no comments: a side that JSON.parse refuses, one with a comment among them, counts.
function isJson(text) {
  try {
    JSON.parse(text)
    return true
  } catch {
    return false
  }
}

function tokensOf(file, text) {
  if (/\.json$/i.test(file) && !isJson(text)) return null
  if (JS.test(file)) return jsTokens(file, text)
  if (SQL.test(file)) return sqlTokens(text)
  return null
}

// Wrangler deletes these two words from a migration before it splits it, even inside a comment or a
// quote: a SQL file holding one reads differently there, so it is never comment-only.
const TRANSACTION_WORDS = /BEGIN TRANSACTION|COMMIT/i

// Whether a file's two sides differ only in comments, blank lines and spacing. A missing side is
// empty; both missing, an unknown extension (YAML and shell among them), a side that does not
// parse or a SQL file with a transaction word on either side counts.
export function isCommentOnly(file, { before, after }) {
  if (before == null && after == null) return false
  if (SQL.test(file) && [before, after].some((text) => TRANSACTION_WORDS.test(text ?? ''))) {
    return false
  }
  const base = tokensOf(file, before ?? '')
  const head = base && tokensOf(file, after ?? '')
  return !!head && base.length === head.length && base.every((token, i) => token === head[i])
}

function sidesOf(file, contentOf) {
  try {
    return contentOf(file) ?? null
  } catch {
    return null
  }
}

// The changed files that count, by level. `contentOf(file)` gives `{ before, after, mode }`, the
// texts null when the file does not exist on that side, `mode` the head's git mode (null where the
// file does not exist there); it is read only for files in a critical path, and a file it cannot
// read (null or a throw) counts. With `noCustomers: true` (the mode, read by the caller) the tagged
// level 1 entries count at level 2 as their tags say; `filesAtBase(folder)` gives the files directly
// in a migrations folder at the merge base, read only to judge an added migration there.
export function criticalFiles({ files, paths, contentOf, noCustomers = false, filesAtBase }) {
  const read = files
    .filter((file) => paths.some(({ glob }) => matchesEntry(file, glob)))
    .map((file) => ({ file, sides: sidesOf(file, contentOf) }))
    .filter(({ file, sides }) => !(sides && isCommentOnly(file, sides)))
  const isPiece = noCustomers === true ? additivePieces({ read, filesAtBase }) : null
  const result = { level1: [], level2: [] }
  for (const { file, sides } of read) {
    const additive = isPiece && (() => isPiece(file, sides))
    result[`level${strictestLevel({ file, paths, additive })}`].push(file)
  }
  return result
}
