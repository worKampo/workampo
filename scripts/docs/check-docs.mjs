// Fails when a versioned markdown file links to a file or heading that does not exist, uses a
// [[wikilink]], or an ADR has no valid frontmatter or disagrees with the ADR index; and when any
// tracked text file names an absolute machine path or a local folder name (ADR-0043, ADR-0081).
// Offline by design: external URLs are never fetched. Each rule is one function that takes a
// parsed document and returns its problems, so a new rule is one more entry in RULES.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, normalize, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse as parseYaml } from 'yaml'

const ROOT = fileURLToPath(new URL('../..', import.meta.url))
const ADR_DIR = 'docs/adr'
const ADR_INDEX = `${ADR_DIR}/README.md`
const ADR_FILE = /^docs\/adr\/(\d{4})-[^/]+\.md$/

// The values ADR_INDEX allows in `status:`; "superseded by" names the ADR that replaces it.
const ADR_STATUS = /^(proposed|accepted|superseded by ADR-\d{4})$/
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/
// A real calendar day: 2026-02-31 rolls over to March, so the round trip differs.
const isDate = (text) =>
  ISO_DATE.test(text) && new Date(`${text}T00:00:00Z`).toISOString().startsWith(text)

const toPosix = (path) => path.split(sep).join('/')

// .work/ holds the branch temporaries: it exists only while a ticket is in progress, never on master.
const isTemporary = (path) => /^(\.\/)?\.work(\/|$)/.test(path)

/** Splits a markdown file into lines with code (fences and inline spans) blanked out. */
export function parse(text) {
  const raw = text.split(/\r?\n/)
  const lines = []
  let fence = null
  let frontmatter = raw[0] === '---'
  for (const [i, line] of raw.entries()) {
    if (frontmatter) {
      if (i > 0 && line === '---') frontmatter = false
      lines.push('')
      continue
    }
    // Any indent: a fence nested in a list item is still code.
    const marker = line.match(/^\s*(`{3,}|~{3,})/)?.[1]
    if (fence) {
      if (marker && marker[0] === fence[0] && marker.length >= fence.length) fence = null
      lines.push('')
      continue
    }
    if (marker) {
      fence = marker
      lines.push('')
      continue
    }
    lines.push(line.replace(/(`+)(?!`)[\s\S]*?(?<!`)\1(?!`)/g, (m) => ' '.repeat(m.length)))
  }
  return { raw, lines }
}

/** GitHub's anchor for a heading text (github-slugger). */
export function slug(heading) {
  // HTML tags give no text: keep only what lies outside angle brackets. The slug is matched
  // against links, never rendered, and the character filter below drops any bracket left.
  const text = heading
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .split('<')
    .map((part, i) => (i === 0 ? part : part.slice(part.indexOf('>') + 1)))
    .join('')
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\p{Pc} -]/gu, '')
    .replace(/ /g, '-')
}

/** Every anchor a markdown file offers: its headings (numbered when repeated) and HTML ids. */
export function anchors(text) {
  const { raw, lines } = parse(text)
  const found = new Set()
  const seen = new Map()
  for (const [i, line] of lines.entries()) {
    const heading = line.match(/^ {0,3}#{1,6}\s+(.*?)(?:\s+#+)?\s*$/)
    if (heading) {
      // The heading keeps its code spans: rebuild it from the raw line.
      const text = raw[i].match(/^ {0,3}#{1,6}\s+(.*?)(?:\s+#+)?\s*$/)[1]
      const base = slug(text)
      const n = seen.get(base) ?? 0
      seen.set(base, n + 1)
      found.add(n ? `${base}-${n}` : base)
    }
    for (const [, id] of raw[i].matchAll(/<a\s+(?:[^>]*\s)?(?:id|name)="([^"]+)"/g)) found.add(id)
  }
  return found
}

/** The link targets of a file, with their 1-based line: inline links, images and definitions. */
export function linkTargets(text) {
  const targets = []
  for (const [i, line] of parse(text).lines.entries()) {
    for (const [, target] of line.matchAll(/\]\(\s*(<[^>]+>|[^)\s]+)/g))
      targets.push({ line: i + 1, target: target.replace(/^<|>$/g, '') })
    const definition = line.match(/^ {0,3}\[[^\]]+\]:\s*(<[^>]+>|\S+)/)
    if (definition) targets.push({ line: i + 1, target: definition[1].replace(/^<|>$/g, '') })
  }
  return targets
}

const dirCache = new WeakMap()
function directories(files) {
  if (!dirCache.has(files)) {
    const dirs = new Set([''])
    for (const f of files) for (let d = dirname(f); d !== '.'; d = dirname(d)) dirs.add(d)
    dirCache.set(files, dirs)
  }
  return dirCache.get(files)
}

/**
 * Rule: a relative link must point to a file of the repo and, for markdown, to one of its headings.
 * `files` is the set of repo paths (POSIX, from the root); `read` returns a markdown file's text.
 */
export function brokenLinks(doc, { files, read }) {
  const problems = []
  const dirs = directories(files)
  for (const { line, target } of linkTargets(doc.text)) {
    if (/^[a-z][a-z0-9+.-]*:/i.test(target)) continue
    const hash = target.indexOf('#')
    const pathPart = hash < 0 ? target : target.slice(0, hash)
    const anchor = hash < 0 ? null : target.slice(hash + 1)
    let path
    try {
      path = decodeURIComponent(pathPart)
    } catch {
      problems.push({ line, message: `malformed link ${target}` })
      continue
    }
    const resolved = path
      ? toPosix(
          normalize(path.startsWith('/') ? path.slice(1) : join(dirname(doc.path), path)),
        ).replace(/\/$/, '')
      : doc.path
    if (isTemporary(resolved)) continue
    if (resolved.startsWith('..') || !(files.has(resolved) || dirs.has(resolved))) {
      problems.push({ line, message: `link to a missing file ${target}` })
      continue
    }
    if (anchor && resolved.endsWith('.md') && !anchors(read(resolved)).has(anchor))
      problems.push({ line, message: `link to a missing heading ${target}` })
  }
  return problems
}

/** Rule: no [[wikilinks]]; GitHub does not render them. */
export function wikilinks(doc) {
  const problems = []
  for (const [i, line] of parse(doc.text).lines.entries())
    for (const [match] of line.matchAll(/\[\[[^\]\n]+\]\]/g))
      problems.push({ line: i + 1, message: `wikilink ${match}: use a markdown link` })
  return problems
}

/** The `key: value` pairs of a file's frontmatter, or null when it has none. */
export function frontmatter(text) {
  const lines = text.split(/\r?\n/)
  if (lines[0] !== '---') return null
  const end = lines.indexOf('---', 1)
  if (end < 0) return null
  const fields = {}
  for (const line of lines.slice(1, end)) {
    const field = line.match(/^([a-z]+):\s*(.*?)\s*$/)
    if (field) fields[field[1]] = field[2]
  }
  return fields
}

/** The Status cell of each ADR in the index, by its 4-digit number. */
export function indexStatuses(indexText) {
  const statuses = new Map()
  for (const line of indexText.split(/\r?\n/)) {
    const row = line.match(/^\|\s*\[ADR-(\d{4})\]\([^)]*\)\s*\|.*\|\s*([^|]*?)\s*\|\s*$/)
    if (row) statuses.set(row[1], row[2])
  }
  return statuses
}

/** Rule: an ADR has `status` and `date` in its frontmatter, and the index row starts with that status. */
export function adrHeader(doc, { read }) {
  const number = doc.path.match(ADR_FILE)?.[1]
  if (!number) return []
  const fields = frontmatter(doc.text)
  if (!fields) return [{ line: 1, message: 'ADR without frontmatter (status, date)' }]
  const problems = []
  if (!ADR_STATUS.test(fields.status ?? ''))
    problems.push({
      line: 1,
      message: `ADR status "${fields.status ?? ''}" is not proposed, accepted or superseded by ADR-NNNN`,
    })
  if (!isDate(fields.date ?? ''))
    problems.push({ line: 1, message: `ADR date "${fields.date ?? ''}" is not YYYY-MM-DD` })
  const indexed = indexStatuses(read(ADR_INDEX)).get(number)
  if (indexed === undefined)
    problems.push({ line: 1, message: `ADR-${number} has no row in ${ADR_INDEX}` })
  else if (
    ADR_STATUS.test(fields.status ?? '') &&
    !new RegExp(`^${fields.status}\\b`).test(indexed)
  )
    problems.push({
      line: 1,
      message: `status "${fields.status}" but ${ADR_INDEX} says "${indexed}"`,
    })
  return problems
}

// A drive letter not inside a word or URL (`https:/` has a letter before the colon), or a home folder.
const MACHINE_PATH = [
  /(?<![\p{L}\p{N}_])[A-Za-z]:[\\/]/u,
  /(?<![\p{L}\p{N}_.:/-])\/(?:Users|home)\/[^\s/'"`]+/u,
]
// The former verify folder; built from parts so this file does not name it.
const FORMER_FOLDERS = [['workampo', 'verify'].join('-')]
// This file names the former folder; project.yaml defines the defaults, so only machine paths there.
const LOCAL_PATH_EXEMPT = new Set(['scripts/docs/check-docs.mjs'])
const LOCAL_NAMES_EXEMPT = new Set(['project.yaml'])
const LOCAL_FILE = 'workspace.local.yaml'

const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const asWord = (name) => new RegExp(`(?<![\\w-])${escapeRegExp(name)}(?![\\w-])`)

// Read once per run: project.yaml and the local file are the same for every file.
const namesByRead = new WeakMap()

/**
 * The local names the rule forbids: the workspace paths of project.yaml and of the person's
 * git-ignored local file (only on their machine, so the pre-commit sees them and CI does not), and
 * folder names that are not their logical name.
 */
function localNames(read, readLocal) {
  if (!namesByRead.has(read)) namesByRead.set(read, readLocalNames(read, readLocal))
  return namesByRead.get(read)
}

const workspaceOf = (text) => {
  try {
    const workspace = parseYaml(text ?? '')?.workspace
    return workspace && typeof workspace === 'object' ? workspace : {}
  } catch {
    // project-check and the workspace commands report a broken file; machine paths are still checked.
    return {}
  }
}

function readLocalNames(read, readLocal) {
  const entries = [
    ...Object.entries(workspaceOf(read('project.yaml'))),
    ...Object.entries(workspaceOf(readLocal?.())),
  ]
  const patterns = FORMER_FOLDERS.map(asWord)
  for (const [name, path] of entries) {
    if (typeof path !== 'string') continue
    for (const form of new Set([path, path.replaceAll('/', '\\'), path.replaceAll('\\', '/')]))
      patterns.push(new RegExp(escapeRegExp(form)))
    const folder = path.split(/[\\/]/).filter(Boolean).at(-1)
    if (folder && folder !== name && folder !== '..') patterns.push(asWord(folder))
  }
  return patterns
}

/** Rule: no absolute machine path nor local folder name, in any tracked text file, code included. */
export function localPaths(doc, { read, readLocal }) {
  if (LOCAL_PATH_EXEMPT.has(doc.path)) return []
  const names = LOCAL_NAMES_EXEMPT.has(doc.path) ? [] : localNames(read, readLocal)
  const patterns = [...MACHINE_PATH, ...names]
  const problems = []
  for (const [i, line] of doc.text.split(/\r?\n/).entries())
    if (patterns.some((pattern) => pattern.test(line)))
      problems.push({
        line: i + 1,
        message:
          'a machine path or local folder name: use the logical name (docs/procedures/work.md)',
      })
  return problems
}

export const RULES = [brokenLinks, wikilinks, adrHeader]
const FILE_RULES = [localPaths]

/** Runs the markdown rules on markdown files and the file rules on every text file; returns `path:line: message` lines. */
export function check(paths, { files, read, readLocal }) {
  return paths.flatMap((path) => {
    if (isTemporary(path)) return []
    const doc = { path, text: read(path) ?? '' }
    // A NUL byte: a binary file, not text.
    if (doc.text.includes('\0')) return []
    const rules = [...(path.endsWith('.md') ? RULES : []), ...FILE_RULES]
    return rules
      .flatMap((rule) => rule(doc, { files, read, readLocal }))
      .map((p) => `${path}:${p.line}: ${p.message}`)
  })
}

// Tracked files plus new ones not yet added, never git-ignored ones: CI would not have those.
function repoFiles() {
  const out = execFileSync(
    'git',
    ['ls-files', '-z', '--cached', '--others', '--exclude-standard'],
    {
      cwd: ROOT,
      encoding: 'utf8',
    },
  )
  // --cached also lists tracked files deleted in the working tree: those are gone.
  return new Set(out.split('\0').filter((f) => f && existsSync(join(ROOT, f))))
}

// The person's local file lives in the main folder, also when this runs in the ticket folder.
function readLocalFile() {
  try {
    const common = execFileSync(
      'git',
      ['rev-parse', '--path-format=absolute', '--git-common-dir'],
      {
        cwd: ROOT,
        encoding: 'utf8',
      },
    )
    const path = join(dirname(common.trim()), LOCAL_FILE)
    return existsSync(path) ? readFileSync(path, 'utf8') : null
  } catch {
    return null
  }
}

const cache = new Map()
const read = (path) => {
  if (!cache.has(path)) cache.set(path, readFileSync(join(ROOT, path), 'utf8'))
  return cache.get(path)
}
// The readers localPaths takes, on this repo: its files and the person's local file.
export const repoReaders = { read, readLocal: readLocalFile }

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const files = repoFiles()
  const paths = [...files].filter((f) => !isTemporary(f)).sort()
  const problems = check(paths, { files, read, readLocal: readLocalFile })
  if (problems.length) {
    console.error(
      `Files with broken links, ADR headers or local paths:\n- ${problems.join('\n- ')}`,
    )
    process.exit(1)
  }
  const markdown = paths.filter((f) => f.endsWith('.md')).length
  console.log(`docs ok (${markdown} markdown files, ${paths.length} files checked for local paths)`)
}
