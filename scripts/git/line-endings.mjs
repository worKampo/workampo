// Line endings are LF in every file of the repo (.gitattributes `* text=auto eol=lf`). Git keeps LF in
// the index, but tools on Windows (the agents' writes, PowerShell) leave CRLF on disk, and the
// pre-commit reads the disk: Biome and the repo checks failed on it and the commit was repeated (#575).
import { execFileSync } from 'node:child_process'
import { lstatSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const CRLF = Buffer.from('\r\n')

// The paths git treats as LF text: not marked binary, -text or eol=crlf in .gitattributes.
export function lfPaths(paths, { root, git = gitText } = {}) {
  if (paths.length === 0) return []
  const fields = git(
    ['--literal-pathspecs', 'check-attr', '-z', 'eol', 'text', 'binary', '--', ...paths],
    root,
  ).split('\0')
  const attrs = new Map()
  for (let i = 0; i + 2 < fields.length; i += 3) {
    const [path, name, value] = fields.slice(i, i + 3)
    attrs.set(path, { ...attrs.get(path), [name]: value })
  }
  return paths.filter((path) => {
    const { eol, text, binary } = attrs.get(path) ?? {}
    return eol !== 'crlf' && text !== 'unset' && binary !== 'set'
  })
}

// The bytes with every CRLF as LF, or null when there is none or the file looks binary (a NUL byte).
// latin1 keeps every byte as it is, whatever the encoding.
export function withLf(bytes) {
  if (!bytes.includes(CRLF) || bytes.includes(0)) return null
  return Buffer.from(bytes.toString('latin1').replaceAll('\r\n', '\n'), 'latin1')
}

/**
 * Rewrites with LF the staged files whose disk copy differs from the index only in line endings, and
 * returns them. A file with other unstaged changes keeps its CRLF: the copy of the staged files
 * checks what is committed then.
 */
export function stagedToLf(files, { root, git = gitText, index = indexBytes } = {}) {
  const crlf = new Map()
  for (const path of files) {
    let fixed = null
    try {
      // A symlink is left alone: rewriting through it would touch its target, maybe outside the repo.
      if (lstatSync(join(root, path)).isSymbolicLink()) continue
      fixed = withLf(readFileSync(join(root, path)))
    } catch {
      continue
    }
    if (fixed) crlf.set(path, fixed)
  }
  const fixedPaths = []
  for (const path of lfPaths([...crlf.keys()], { root, git })) {
    const fixed = crlf.get(path)
    if (!fixed.equals(index(path, root))) continue
    writeFileSync(join(root, path), fixed)
    fixedPaths.push(path)
  }
  return fixedPaths
}

function gitText(args, cwd) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
}

function indexBytes(path, cwd) {
  return execFileSync('git', ['show', `:${path}`], { cwd, maxBuffer: 64 * 1024 * 1024 })
}
