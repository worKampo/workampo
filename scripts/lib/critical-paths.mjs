// The critical paths of docs/procedures/critical-paths.md in two levels, and whether a changed file
// counts: one whose base and head contents are equal once the comments, blank lines and spacing of
// its language are dropped does not. Level 1 (the critical product) needs size:L; level 2 (harness
// and infrastructure) takes any size and needs the reviewer's security pass.
import { matchesGlob } from 'node:path/posix'
import ts from 'typescript'

export const CRITICAL_PATHS_FILE = 'docs/procedures/critical-paths.md'

// `- `glob`` lines; the level is that of the last `## Level N` heading. Any other `## ` heading, or
// none yet, gives level 1, the strict one.
export function parseCriticalPaths(text) {
  const paths = []
  let level = 1
  for (const line of (text ?? '').split('\n')) {
    const heading = line.match(/^## (.*)$/)
    if (heading) level = Number(heading[1].match(/^Level ([12])\b/)?.[1] ?? 1)
    const glob = line.match(/^- `([^`]+)`/)?.[1]
    if (glob) paths.push({ glob, level })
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

// 1 or 2, the strictest level whose glob matches; 0 outside every critical path.
export function levelOf(file, paths) {
  const levels = paths.filter(({ glob }) => matchesEntry(file, glob)).map(({ level }) => level)
  return levels.length ? Math.min(...levels) : 0
}

const JS = /\.(?:[cm]?[jt]sx?|jsonc?)$/
const SQL = /\.sql$/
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

// Where each quote of SQL closes: '' and "" escape their quote, `` likewise, [ ] has no escape.
const CLOSE = { "'": "'", '"': '"', '`': '`', '[': ']' }

// A SQL text with its `--` and `/* */` comments outside quotes dropped and its spacing outside
// quotes made one space; a quote keeps its text as it is, spacing included. Null when a quote or a
// block comment never closes.
function sqlTokens(text) {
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
    } else {
      if (/\s/.test(char)) space = true
      else emit(char)
      i++
    }
  }
  return [out]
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

// Whether a file's two sides differ only in comments, blank lines and spacing. A missing side is
// empty; both missing, an unknown extension (YAML and shell among them) or a side that does not
// parse counts.
export function isCommentOnly(file, { before, after }) {
  if (before == null && after == null) return false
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

// The changed files that count, by level. `contentOf(file)` gives `{ before, after }`, each null
// when the file does not exist on that side; it is read only for files in a critical path, and a
// file it cannot read (null or a throw) counts.
export function criticalFiles({ files, paths, contentOf }) {
  const result = { level1: [], level2: [] }
  for (const file of files) {
    const level = levelOf(file, paths)
    if (!level) continue
    const sides = sidesOf(file, contentOf)
    if (!(sides && isCommentOnly(file, sides))) result[`level${level}`].push(file)
  }
  return result
}
