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

// 1 or 2, the strictest level whose glob matches; 0 outside every critical path.
export function levelOf(file, paths) {
  const levels = paths.filter(({ glob }) => matchesGlob(file, glob)).map(({ level }) => level)
  return levels.length ? Math.min(...levels) : 0
}

const JS = /\.(?:[cm]?[jt]sx?|jsonc?)$/
const SQL = /\.sql$/
const { FirstJSDocNode, LastJSDocNode } = ts.SyntaxKind

// The tokens of a JS, TS or JSON text with no comment: the parser's leaves, so a `//` or a `*`
// inside a template, a regular expression or JSX text stays code. A shebang is code. Null when the
// text does not parse.
function jsTokens(file, text) {
  const kind = /\.jsonc?$/.test(file) ? ts.ScriptKind.JSON : undefined
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, kind)
  if (source.parseDiagnostics.length) return null
  const tokens = text.startsWith('#!') ? [text.split('\n')[0].trim()] : []
  const visit = (node) => {
    if (node.kind >= FirstJSDocNode && node.kind <= LastJSDocNode) return
    const children = node.getChildren(source)
    if (children.length) return children.forEach(visit)
    const token = node.getText(source)
    if (token) tokens.push(`${node.kind} ${token}`)
  }
  visit(source)
  return tokens
}

// Where each quote of SQL closes: '' and "" escape their quote, `` likewise, [ ] has no escape.
const CLOSE = { "'": "'", '"': '"', '`': '`', '[': ']' }

// A SQL text with its `--` and `/* */` comments outside quotes dropped and its spacing outside
// quotes made one space. Null when a quote or a block comment never closes.
function sqlTokens(text) {
  let out = ''
  let i = 0
  while (i < text.length) {
    const char = text[i]
    const close = CLOSE[char]
    if (close) {
      let end = text.indexOf(close, i + 1)
      while (end >= 0 && close !== ']' && text[end + 1] === close)
        end = text.indexOf(close, end + 2)
      if (end < 0) return null
      out += text.slice(i, end + 1)
      i = end + 1
    } else if (text.startsWith('--', i)) {
      const end = text.indexOf('\n', i)
      out += ' '
      i = end < 0 ? text.length : end
    } else if (text.startsWith('/*', i)) {
      const end = text.indexOf('*/', i + 2)
      if (end < 0) return null
      out += ' '
      i = end + 2
    } else {
      out += /\s/.test(char) ? ' ' : char
      i++
    }
  }
  return [out.replace(/ {2,}/g, ' ').trim()]
}

function tokensOf(file, text) {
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
