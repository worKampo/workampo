// What Claude Code is doing, in a few words for the console, from the events it already prints.
// Never the text of a command, which may hold a key: only what kind of command it is.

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

const nameOf = (path) => path.split(/[\\/]/).at(-1)

function ofTool({ name, input = {} }) {
  if (name === 'Bash') {
    const known = COMMANDS.find(([pattern]) => pattern.test(input.command))
    return known?.[1] ?? 'ejecuta una orden'
  }
  if (name === 'Grep' || name === 'Glob') return 'busca'
  const path = input.file_path ?? input.notebook_path
  if (!FILES[name] || !path) return null
  return name === 'Read' && /\.(?:png|jpe?g|webp)$/i.test(path)
    ? 'mira la pantalla'
    : `${FILES[name]} ${nameOf(path)}`
}

/** What one event tells: { doing } for the grey line, { note } for a line that stays, or {}. */
export function whatItDoes(event) {
  if (event.type === 'system' && event.subtype === 'compact_boundary')
    return { note: 'Resume el contexto y sigue' }
  if (event.type !== 'assistant') return {}
  const content = event.message?.content
  const tool = Array.isArray(content) && content.findLast((part) => part.type === 'tool_use')
  return tool ? { doing: ofTool(tool) } : {}
}
