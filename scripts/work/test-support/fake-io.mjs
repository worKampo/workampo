import { slashes } from '../work-test-support.mjs'
import { CONFIG } from './fixtures.mjs'

export function fakeIo(responses, { env = {}, files = {} } = {}) {
  const calls = []
  const inputs = []
  const envs = []
  const output = []
  const warnings = []
  const writes = {}
  const options = []
  const io = {
    env,
    calls,
    options,
    inputs,
    envs,
    output,
    warnings,
    writes,
    isInteractive: false,
    log: (text) => output.push(text),
    warn: (text) => warnings.push(text),
    now: () => new Date('2026-11-18T10:42:00Z'),
    exists: (path) => Object.keys(files).some((name) => slashes(path).endsWith(name)),
    // What the code wrote reads back, like a real file.
    readFile: (path) => {
      if (slashes(path) in writes) return writes[slashes(path)]
      const name = Object.keys(files).find((file) => slashes(path).endsWith(file))
      if (name === undefined) throw Object.assign(new Error(`ENOENT: ${path}`), { code: 'ENOENT' })
      return files[name]
    },
    writeFile: (path, text) => {
      writes[slashes(path)] = text
    },
    // Recursive, like readdirSync with { recursive: true }: names relative to dir.
    list: (dir) =>
      Object.keys(files).flatMap((name) => {
        const parts = name.split('/')
        for (let i = parts.length - 1; i > 0; i--)
          if (slashes(dir).endsWith(parts.slice(0, i).join('/'))) return [parts.slice(i).join('/')]
        return []
      }),
    // biome-ignore lint/complexity/useMaxParams: io.run keeps execFileSync's (file, args, options).
    run: (command, args, runOptions) => {
      calls.push([command, ...args])
      options.push(runOptions ?? {})
      if (runOptions?.input) inputs.push(runOptions.input)
      if (runOptions?.env) envs.push(runOptions.env)
      // Slashes ignored, so a `git -C <dir>` key matches on Windows and POSIX alike.
      const key = slashes([command, ...args].join(' '))
      const match = Object.keys(responses)
        .filter((prefix) => key.startsWith(slashes(prefix)))
        .sort((a, b) => b.length - a.length)[0]
      if (match === undefined) throw new Error(`unexpected ${key}`)
      let value = responses[match]
      if (typeof value === 'function') value = value(args)
      if (value instanceof Error) throw value
      return typeof value === 'string' ? value : JSON.stringify(value)
    },
  }
  return io
}

export const TOKEN = 'ghs_secret'
export const IDENTITY = {
  'git config user.email': CONFIG.github.commitEmail,
  'gh api user': 'workampo-dev\n',
  'gh api /installation/repositories': '["worKampo/workampo"]',
}
export const BOARD_API = {
  'gh project view': { id: 'P1' },
  'gh project field-list': {
    fields: [
      {
        id: 'F1',
        name: 'Status',
        options: ['Define', 'Build', 'Review', 'Done'].map((name) => ({ id: `O-${name}`, name })),
      },
    ],
  },
  'gh project item-add': { id: 'I1' },
  'gh project item-edit': '',
}

const WRITE_CALLS = [
  'git switch',
  'git fetch',
  'git add',
  'git commit',
  'git rm',
  'git push',
  'gh issue develop',
  'gh issue close',
  'gh issue comment',
  'gh issue create',
  'gh issue edit',
  'gh api -X',
  'gh pr create',
  'gh pr comment',
  'gh project item-add',
  'gh project item-edit',
]
export const writeCalls = (io) =>
  io.calls.map((call) => call.join(' ')).filter((c) => WRITE_CALLS.some((w) => c.startsWith(w)))
