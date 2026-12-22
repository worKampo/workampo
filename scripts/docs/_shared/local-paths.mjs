// The rule against absolute machine paths and local folder names in any tracked text file
// (ADR-0101, ADR-0093). This file defines the patterns, so it is the one file the rule skips.
import { parse as parseYaml } from 'yaml'

// A drive letter not inside a word or URL (`https:/` has a letter before the colon), or a home folder.
const MACHINE_PATH = [
  /(?<![\p{L}\p{N}_])[A-Za-z]:[\\/]/u,
  /(?<![\p{L}\p{N}_.:/-])\/(?:Users|home)\/[^\s/'"`]+/u,
]
// The former verify folder; built from parts so this file does not name it.
const FORMER_FOLDERS = [['workampo', 'verify'].join('-')]
// This file names the former folder; project.yaml defines the defaults, so only machine paths there.
const LOCAL_PATH_EXEMPT = new Set(['scripts/docs/_shared/local-paths.mjs'])
const LOCAL_NAMES_EXEMPT = new Set(['project.yaml'])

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
