// What Claude Code is doing, in a few words for the console, from the events it already prints.
// Never the text of a command, which may hold a key: what the agent says it is for, or its kind.
import { hideNoEntra } from '../../lib/no-entra/no-entra.mjs'

const THINKS = 'piensa'
// The first that fits wins. Each looks only where a command begins.
const at = (commands) => new RegExp(`(?:^|[;&|\\n])\\s*(?:${commands})(?:\\s|$)`)
const COMMANDS = [
  [at('git commit'), 'hace un commit'],
  [
    at(
      'node --test|pnpm (?:run )?(?:test|e2e|check:\\S+)|pnpm exec turbo run test|pnpm .*\\bvitest\\b.*',
    ),
    'pasa las pruebas',
  ],
  [at('pnpm screens|pnpm dev'), 'mira la pantalla'],
  [/^\s*(?:grep|rg|find|ls|git grep)\s/, 'busca'],
]
const FILES = {
  Read: 'lee',
  Edit: 'edita',
  MultiEdit: 'edita',
  NotebookEdit: 'edita',
  Write: 'crea',
}
// A path of the computer, between quotes or not. One of the repo has no root, and stays.
const ROOT = String.raw`(?:[a-z]:[\\/]|\\\\|~[\\/]|file:|\/[\w.-]+\/)`
const PATHS = [
  new RegExp(`(["'\`«])${ROOT}[^"'\`»]*["'\`»]`, 'gi'),
  // It may have spaces, so it goes on to the last slash: better to lose words than to show a path.
  new RegExp(String.raw`(?<![\w./\\-])${ROOT}(?:.*[\\/])?\S*`, 'gi'),
  // Any other with a backslash.
  /\S*\\\S*/g,
]

const nameOf = (path) => path.split(/[\\/]/).at(-1)

/** What the agent says a command is for, with nothing private, or '' when it says nothing good. */
function describe({ description = '', command }) {
  if (command && description.includes(command.trim())) return ''
  const plain = PATHS.reduce((text, path) => text.replace(path, ''), description)
  return hideNoEntra(plain).replace(/\s+/g, ' ').trim()
}

function ofCommand(input) {
  const known = COMMANDS.find(([pattern]) => pattern.test(input.command))
  return describe(input) || (known?.[1] ?? 'ejecuta una orden')
}

/** The folder of a search, only when it is inside the ticket's own. */
function ofSearch({ path = '' }, cwd) {
  const [folder, root] = [path, cwd].map((one) => one.replaceAll('\\', '/').replace(/\/+$/, ''))
  const isInside = root && folder.toLowerCase().startsWith(`${root.toLowerCase()}/`)
  const inner = isInside ? folder.slice(root.length + 1) : folder.replace(/^\.\//, '')
  return !inner || /^(?:[a-z]:|[/~]|\.{1,2}(?:\/|$))/i.test(inner) ? 'busca' : `busca en ${inner}`
}

function ofTool({ name, input = {} }, cwd) {
  if (name === 'Bash') return ofCommand(input)
  if (name === 'Grep' || name === 'Glob') return ofSearch(input, cwd)
  if (name === 'WebFetch') return 'lee la documentación'
  if (name === 'Agent') return describe(input) || 'pide ayuda a otro agente'
  const path = input.file_path ?? input.notebook_path
  if (!FILES[name] || !path) return THINKS
  return name === 'Read' && /\.(?:png|jpe?g|webp)$/i.test(path)
    ? 'mira la pantalla'
    : `${FILES[name]} ${nameOf(path)}`
}

/**
 * Follows the events: each gives { doing, since } for the grey line, { note } for a line that stays,
 * or {}. Between the end of an action and the next one, it thinks.
 */
export function createDoing(now = Date.now) {
  // By its id, what has begun and not ended: there may be several at once.
  const running = new Map()
  let thinking = null
  let cwd = ''
  let isCompacted = false
  return (event) => {
    if (event.type === 'system' && event.subtype === 'compact_boundary') {
      // Said once: a long ticket does it many times.
      const isFirst = !isCompacted
      isCompacted = true
      return isFirst ? { note: 'Resume el contexto y sigue' } : {}
    }
    if (event.type === 'system') cwd = event.cwd ?? cwd
    else if (!['assistant', 'user'].includes(event.type)) return {}

    const content = event.message?.content
    for (const part of Array.isArray(content) ? content : []) {
      if (part.type === 'tool_use') running.set(part.id, { doing: ofTool(part, cwd), since: now() })
      if (part.type === 'tool_result') running.delete(part.tool_use_id)
    }
    if (running.size) thinking = null
    else thinking ??= { doing: THINKS, since: now() }
    return thinking ?? [...running.values()].at(-1)
  }
}
