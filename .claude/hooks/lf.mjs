// PostToolUse for every agent (project settings): a file of the repo that Write, Edit or MultiEdit left
// with CRLF line endings becomes LF on disk at once, as .gitattributes asks (note 575). Binaries and
// what .gitattributes marks otherwise stay as they are. It never blocks the tool.
import { readFileSync, writeFileSync } from 'node:fs'
import { isAbsolute, relative, resolve, sep } from 'node:path'
import { lfPaths, throughSymlink, withLf } from '../../scripts/git/line-endings/line-endings.mjs'

let event
try {
  event = JSON.parse(readFileSync(0, 'utf8'))
} catch {
  process.exit(0)
}
const root = resolve(process.env.CLAUDE_PROJECT_DIR ?? event.cwd ?? '.')
const raw = event.tool_input?.file_path
if (!raw) process.exit(0)
const file = resolve(event.cwd ?? root, raw)
const path = relative(root, file)
if (!path || isAbsolute(path) || path.startsWith('..') || path.startsWith(`.git${sep}`))
  process.exit(0)

try {
  // A path through a symlink, the file or a folder, is left alone: writing through it would touch its
  // target, maybe outside the repo.
  if (throughSymlink(root, path)) process.exit(0)
  const fixed = withLf(readFileSync(file))
  if (fixed && lfPaths([path.replaceAll(sep, '/')], { root }).length > 0) writeFileSync(file, fixed)
} catch {
  // A missing file, a folder outside git or a git error: nothing to fix here.
}
