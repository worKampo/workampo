// Runs the docs rules over the repo's files: broken links, wikilinks, ADR headers and, on every
// tracked text file, machine paths and local folder names (ADR-0101, ADR-0093).
// Offline by design: external URLs are never fetched. Each rule is one function that takes a
// parsed document and returns its problems, so a new rule is one more entry in RULES.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { localPaths } from '../_shared/local-paths.mjs'
import { adrHeader } from './check-docs.adr-header.mjs'
import { brokenLinks, isTemporary, wikilinks } from './check-docs.links.mjs'

const ROOT = fileURLToPath(new URL('../../..', import.meta.url))
const LOCAL_FILE = 'workspace.local.yaml'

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
