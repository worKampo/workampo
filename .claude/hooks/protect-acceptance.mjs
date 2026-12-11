// PreToolUse for every agent (project settings): only the test designer writes acceptance
// scenarios (ADR-0030, ADR-0080). Claude Code sets agent_type inside a subagent; the main session has none.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

let event
try {
  event = JSON.parse(readFileSync(0, 'utf8'))
} catch {
  console.error('Blocked: the acceptance hook could not parse its input.')
  process.exit(2)
}
const input = event.tool_input ?? {}
// Resolve `..` and lowercase; Windows also ignores trailing dots and spaces in a segment ("e2e./acceptance ").
const raw = input.file_path ?? input.notebook_path ?? ''
const path = raw ? resolve(raw).replaceAll('\\', '/').toLowerCase() : ''
if (/(^|\/)e2e[. ]*\/acceptance[. ]*(\/|$)/.test(path) && event.agent_type !== 'test-designer') {
  console.error(
    `Blocked: ${raw} is a protected acceptance scenario; only the test-designer subagent writes it (ADR-0030).`,
  )
  process.exit(2)
}
