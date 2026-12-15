// The critical paths of docs/procedures/critical-paths.md in two levels, and whether a file's diff
// counts: a diff that only changes blank lines or comments of the file's language does not.
// Level 1 (the critical product) needs size:L; level 2 (harness and infrastructure) takes any size
// and needs the reviewer's security pass.
import { matchesGlob } from 'node:path/posix'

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

const JS = /\.(?:[cm]?[jt]sx?|jsonc)$/
const SQL = /\.sql$/
const HASH = /\.(?:ya?ml|sh|bash)$/

// One line of a hunk side: 'blank', 'comment', 'open' or 'close' of a block comment, or 'code'.
// A shebang is code. In JS a block comment counts only whole: `/* a */` on one line, or opened by
// a `/*` line and closed by a `*/` line of the same run, so two lines cannot comment out the code
// between them.
function kindOf(text, language) {
  const line = text.trim()
  if (!line) return 'blank'
  if (language === 'sql') return line.startsWith('--') ? 'comment' : 'code'
  if (language === 'hash')
    return line.startsWith('#') && !line.startsWith('#!') ? 'comment' : 'code'
  if (line.startsWith('//')) return 'comment'
  const close = line.indexOf('*/')
  if (line.startsWith('/*')) {
    if (close < 0) return 'open'
    return close === line.length - 2 ? 'comment' : 'code'
  }
  if (!line.startsWith('*')) return 'code'
  if (close < 0) return 'comment'
  return close === line.length - 2 ? 'close' : 'code'
}

function languageOf(file) {
  if (JS.test(file)) return 'js'
  if (SQL.test(file)) return 'sql'
  if (HASH.test(file)) return 'hash'
  return null
}

// The hunks of one file's patch: every line after the first `@@`, `+` added, `-` removed, ` `
// context. Headers come before it, so a removed `-- note` (`--- note`) is never read as one.
function hunksOf(patch) {
  const hunks = []
  for (const line of patch.split('\n')) {
    if (line.startsWith('@@')) hunks.push([])
    else if (hunks.length && /^[-+ ]/.test(line)) hunks.at(-1).push(line)
  }
  return hunks
}

// Whether one hunk changes only blank lines and whole comments. Each side keeps its own open block;
// a context line inside an open block means the block wraps code.
function hunkIsCommentOnly(lines, language) {
  const open = { '+': false, '-': false }
  for (const line of lines) {
    const side = line[0]
    if (side === ' ') {
      if (open['+'] || open['-']) return false
      continue
    }
    const kind = kindOf(line.slice(1), language)
    if (kind === 'code') return false
    if (kind === 'open') open[side] = true
    if (kind === 'close') {
      if (!open[side]) return false
      open[side] = false
    }
  }
  return !(open['+'] || open['-'])
}

// A file whose patch is missing, has no hunk (binary, mode only) or has an unknown extension counts.
export function isCommentOnly(file, patch) {
  const language = languageOf(file)
  if (!(language && patch)) return false
  const hunks = hunksOf(patch)
  return hunks.length > 0 && hunks.every((lines) => hunkIsCommentOnly(lines, language))
}

// A whole diff (several files, any context) split into each file's patch, keyed by its new path, or
// its old one for a deletion. A file with no plain `+++ b/` or `--- a/` line (binary, quoted name)
// is left out, so it has no patch and counts.
export function patchesByFile(diff) {
  const patches = new Map()
  for (const chunk of (diff ?? '').split(/^(?=diff --git )/m)) {
    const header = chunk.split(/^@@/m)[0]
    const path = header.match(/^\+\+\+ b\/(.+)$/m)?.[1] ?? header.match(/^--- a\/(.+)$/m)?.[1]
    if (path) patches.set(path, chunk)
  }
  return patches
}

// The changed files that count, by level. `patchOf(file)` gives that file's diff (any context);
// it is read only for files in a critical path.
export function criticalFiles({ files, paths, patchOf }) {
  const result = { level1: [], level2: [] }
  for (const file of files) {
    const level = levelOf(file, paths)
    if (level && !isCommentOnly(file, patchOf(file))) result[`level${level}`].push(file)
  }
  return result
}
