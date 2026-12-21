// Line endings are LF in every file of the repo (.gitattributes `* text=auto eol=lf`). Git keeps LF in
// the index, but tools on Windows (the agents' writes, PowerShell) leave CRLF on disk, and the
// pre-commit read the disk: Biome and the repo checks failed on it and the commit was repeated (#575).
import { execFileSync } from 'node:child_process'
import { lstatSync, readFileSync } from 'node:fs'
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
 * The staged LF files whose disk copy has CRLF: the disk then differs from what is committed (git keeps
 * LF in the index), so the pre-commit checks the copy of the staged files. Read only: the pre-commit
 * never rewrites the disk an editor may still be writing, nor the index gitleaks scanned.
 */
export function crlfOnDisk(files, { root, git = gitText } = {}) {
  const crlf = files.filter((path) => {
    try {
      return withLf(readFileSync(join(root, path))) !== null
    } catch {
      return false
    }
  })
  return lfPaths(crlf, { root, git })
}

/**
 * Whether a path inside root goes through a symlink, in any folder or in the file itself: writing
 * through it would touch its target, maybe outside the repo. A missing part counts as none.
 */
export function throughSymlink(root, path) {
  let at = root
  for (const part of path.split(/[\\/]/).filter(Boolean)) {
    at = join(at, part)
    try {
      if (lstatSync(at).isSymbolicLink()) return true
    } catch {
      return false
    }
  }
  return false
}

function gitText(args, cwd) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
}
