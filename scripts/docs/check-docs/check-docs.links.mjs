// The links of markdown files: which targets a file links to, which anchors a file offers and which
// links break, plus the wikilink rule. Code (fences and inline spans) is blanked out first.
import { dirname, join, normalize, sep } from 'node:path'

const toPosix = (path) => path.split(sep).join('/')

// .work/ holds the branch temporaries: it exists only while a ticket is in progress, never on master.
export const isTemporary = (path) => /^(\.\/)?\.work(\/|$)/.test(path)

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
    for (const [, id] of raw[i].matchAll(/<(?:a|h[1-6])\s+(?:[^>]*\s)?(?:id|name)="([^"]+)"/g))
      found.add(id)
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

// A decision is not rewritten: its links to pages that Git keeps as history may break, never those
// to another decision (ADR-0108).
const isHistory = ({ doc, resolved }) =>
  /^docs\/adr\/(archive\/)?\d{4}-/.test(doc.path) && !resolved.startsWith('docs/adr/')

// A text of the public web links to a guide by its address, which is the guide's file.
const guideFile = ({ doc, path }) => {
  const [, language, key] = path.match(/^\/([a-z]{2})\/docs\/(.+?)\/$/) ?? []

  return key && doc.path.startsWith('apps/marketing/src/content/')
    ? `/apps/marketing/src/content/docs/${language}/${key}.md`
    : path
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
      path = guideFile({ doc, path: decodeURIComponent(pathPart) })
    } catch {
      problems.push({ line, message: `malformed link ${target}` })
      continue
    }
    const resolved = path
      ? toPosix(
          normalize(path.startsWith('/') ? path.slice(1) : join(dirname(doc.path), path)),
        ).replace(/\/$/, '')
      : doc.path
    if (isTemporary(resolved) || isHistory({ doc, resolved })) continue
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
