// What is Claude Code's own: its flags, its permissions by list and the events it prints. Any other
// agent runs without this file (agent.mjs).
// `claude -p` uses the person's subscription; an API key in the environment would win over it, so
// agent.mjs removes it, and at the first notice of paid extra usage the
// agent is cut and the queue stops. No flag forbids that use beforehand: only the account can.
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { createDoing } from './agent.claude.doing.mjs'

const COMMANDS =
  'git pnpm node ls cat head tail grep rg sed awk find wc sort uniq diff cut tr echo printf pwd cd mkdir cp mv test sleep'
const TOOLS = 'Read Glob Grep Agent'
// Of the web, only the documentation of what is used here.
const DOCS =
  'developers.cloudflare.com developer.mozilla.org docs.github.com react.dev hono.dev zod.dev tanstack.com orm.drizzle.team tailwindcss.com playwright.dev vitest.dev vite.dev nodejs.org'
const ALLOWED = [
  ...TOOLS.split(' '),
  ...COMMANDS.split(' ').map((name) => `Bash(${name} *)`),
  ...DOCS.split(' ').map((site) => `WebFetch(domain:${site})`),
]
// The deny rules of .claude/settings.json always apply on top of these.
// One console only: on Windows there is PowerShell too, and the list would not cover it.
const DENIED = [
  'PowerShell',
  ...['Bash(git push*)', 'Bash(git -*)', 'Bash(git config*)'],
  ...['Bash(git commit*--no-verify*)', 'Bash(git commit* -n*)'],
  ...['Read(../business/**)', 'Read(../backups/**)'],
]

// The sign-in of this project, when the machine has one apart from the person's own.
const OWN_DIR = join(homedir(), '.claude-workampo')
export const claudeEnv = () =>
  process.env.CLAUDE_CONFIG_DIR || !existsSync(OWN_DIR) ? {} : { CLAUDE_CONFIG_DIR: OWN_DIR }

export const claudeArgs = (own) => [
  '-p',
  ...own,
  ...['--output-format', 'stream-json', '--verbose'],
  // Only the repo's settings: the person's own plugins, skills and servers do not take part.
  ...['--setting-sources', 'project,local', '--strict-mcp-config'],
  // Edits only inside the folder; what is not on the list is denied, never asked.
  ...['--permission-mode', 'acceptEdits', '--permission-prompts', 'none'],
  ...['--allowedTools', ...ALLOWED],
  ...['--disallowedTools', ...DENIED],
]

/**
 * Reads the events one by one; `line()` is false when the agent has to be cut at once, and
 * `result()` gives { isOk, text, limitUntil, fatal }. `view` is the console, told what it does.
 */
export function claudeReader(view, now) {
  const last = {}
  const whatItDoes = createDoing(now)
  let isPaid = false
  return {
    line(line) {
      if (!line.startsWith('{')) return true
      const event = JSON.parse(line)
      isPaid ||= Boolean(event.rate_limit_info?.isUsingOverage)
      last[event.type] = event
      const { doing, since, note } = whatItDoes(event)
      // A long ticket does it many times, and with several agents.
      if (note) view?.note(note, { isOnce: true })
      if (doing) view?.doing(doing, since)
      return !isPaid
    },
    result() {
      const { is_error: isError = true, result: text = '' } = last.result ?? {}
      const limit = last.rate_limit_event?.rate_limit_info ?? {}
      const isLoggedOut = isError && /authenticat|\/login|logged in/i.test(text)
      const isLimited = isError && limit.status === 'rejected' && limit.resetsAt
      const fatal =
        (isPaid && 'La suscripción ha llegado a su límite y empieza a cobrar: lo he parado.') ||
        (isLoggedOut && 'La sesión de Claude ha caducado: claude auth login --claudeai') ||
        null
      const limitUntil = isLimited ? new Date(limit.resetsAt * 1000) : null
      return { isOk: !isError, text, limitUntil, fatal }
    },
  }
}
