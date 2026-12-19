// PreToolUse for every agent (project settings): a long file is read by line range, never whole
// (AGENTS.md §1.5, note 553). Blocks a Read with no offset or limit, and a bare `cat <file>`, of a
// text file over CHARS bytes: the docs hold one paragraph per line, so lines do not bound it.
import { readFileSync, statSync } from 'node:fs'
import { extname, resolve } from 'node:path'

const CHARS = 24_000
const MEDIA = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.pdf', '.ipynb'])

let event
try {
  event = JSON.parse(readFileSync(0, 'utf8'))
} catch {
  process.exit(0)
}
const input = event.tool_input ?? {}
const cat = /^\s*cat\s+("[^"]+"|'[^']+'|[^\s|;&<>"']+)\s*$/.exec(input.command ?? '')
const isWholeRead =
  event.tool_name === 'Read' && input.offset === undefined && input.limit === undefined
let raw = isWholeRead ? input.file_path : null
if (event.tool_name === 'Bash' && cat) raw = cat[1].replace(/^["']|["']$/g, '')
// A tool result the harness saved to disk is read whole on purpose, as the harness says.
const isToolResult = /[\\/]tool-results[\\/]/.test(raw ?? '')
if (!raw || isToolResult || MEDIA.has(extname(raw).toLowerCase())) process.exit(0)
let size = 0
try {
  size = statSync(resolve(event.cwd ?? '.', raw)).size
} catch {
  process.exit(0)
}
if (size > CHARS) {
  console.error(
    `Blocked: ${raw} is long (${size} bytes). Find the lines with Grep (or grep -n), then Read them with offset and limit (AGENTS.md §1.5).`,
  )
  process.exit(2)
}
