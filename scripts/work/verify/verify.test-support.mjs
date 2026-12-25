import { MAIN, slashes, TICKET_DIR } from '../_shared/work-test-support.mjs'
import { TICKET2, TICKET2_DIR } from '../start/start.two-folders.test-support.mjs'

export const BRANCH = 'feature/9-automation'
export const HEAD = 'abc1230000000000000000000000000000000000'
export const OLDER = 'def4560000000000000000000000000000000000'
export const TICKET = slashes(TICKET_DIR)
export const DATA = `${TICKET}/apps/api/.wrangler/verify`
// Ticket 450: the check mark of an app port (one per port, in the shared git folder), and the second ticket folder.
export const markOf = (port) => `${slashes(MAIN)}/.git/workampo-check-${port}.json`
export const MARK = markOf(8787)
export { TICKET2, TICKET2_DIR }
export const DATA2 = `${TICKET2}/apps/api/.wrangler/verify`
export const WORK_LOG = {
  user: { login: 'workampo-agents[bot]', type: 'Bot' },
  body: '## Work log\n- [ ] Open /health',
}
export const GLOBAL = [
  '0000_create_users.sql',
  '0001_create_identities.sql',
  '0002_create_sessions.sql',
]
export const SHARD = ['0000_create_units.sql']

// Serves `gh api repos/<repo>/issues/<n>/comments --paginate --jq .[]`.
const commentsOf = (items) => (args) =>
  (items.find((item) => args[1].includes(`/issues/${item.number}/`))?.comments ?? [])
    .map((comment) => JSON.stringify(comment))
    .join('\n')
/**
 * The `ticket` folder (TICKET_DIR): folder (exists), folderBranch, dirty (`status --porcelain`),
 * head (its HEAD) and remote (origin/<branch>; pushed false: the branch is not on origin).
 * database: 'none', 'seeded' or 'unseeded'.
 * applied: migration names in the kept database, answered to `wrangler d1 execute`.
 * changed: files that differ between the mark's commit and HEAD (--pull).
 * serving: answers of isServing in order, then `after`.
 * listening: ports isListening reports as taken.
 * running: the check mark of the last full run (in the shared git folder), or null when there is none.
 * toplevel: the folder `pnpm work run` is launched from.
 * second: the ticket's branch is in the `ticket2` folder (folderBranch there) and `ticket` is on another branch.
 * markAt: the path the running check mark is served at (default MARK).
 */
export function verifyIo({
  serving = [false, true],
  after = false,
  listening = [],
  folder = true,
  folderBranch = BRANCH,
  dirty = '',
  dirtyLater = null,
  fetchFails = false,
  head = HEAD,
  remote = HEAD,
  pushed = true,
  database = 'none',
  running = { number: 9, branch: BRANCH, commit: OLDER, dir: TICKET },
  applied = { global: GLOBAL, shard: SHARD },
  changed = '',
  comments = {},
  toplevel = TICKET,
  second = false,
  markAt = MARK,
} = {}) {
  const calls = []
  const envs = []
  const output = []
  const warnings = []
  const writes = {}
  const branchMigrations = [TICKET, TICKET2].flatMap((root) => [
    ...GLOBAL.map((name) => `${root}/packages/db/migrations/global.d1/${name}`),
    ...SHARD.map((name) => `${root}/packages/db/migrations/shard.d1/${name}`),
  ])
  const remoteRef = (arg) => arg.replace(/^refs\/remotes\//, '') === `origin/${BRANCH}`
  let statuses = 0
  const git = (args) => {
    const line = slashes(args.join(' '))
    if (/(^| )fetch /.test(line) && fetchFails)
      throw new Error('fatal: unable to access the remote')
    if (line.includes('--git-common-dir')) return `${slashes(MAIN)}/.git\n`
    if (line.includes('--show-toplevel')) return `${toplevel}\n`
    if (line.startsWith(`-C ${TICKET}`) && !folder)
      throw new Error(`fatal: cannot change to '${TICKET}': No such file or directory`)
    if (line.startsWith('for-each-ref')) return `${BRANCH}\n`
    if (/(^| )fetch /.test(line) && !pushed)
      throw new Error(`fatal: couldn't find remote ref ${BRANCH}`)
    if (/(^| )ls-remote /.test(line)) return pushed ? `${remote}\trefs/heads/${BRANCH}\n` : ''
    if (line.includes('branch --show-current'))
      return second && !line.includes(TICKET2) ? 'feature/12-other\n' : `${folderBranch}\n`
    if (line.includes('status --porcelain'))
      return ++statuses > 1 && dirtyLater !== null ? dirtyLater : dirty
    if (line.includes('worktree list'))
      return folder
        ? `worktree ${slashes(MAIN)}\nHEAD ${OLDER}\nbranch refs/heads/master\n\nworktree ${TICKET}\nHEAD ${head}\nbranch refs/heads/${second ? 'feature/12-other' : folderBranch}\n${second ? `\nworktree ${TICKET2}\nHEAD ${head}\nbranch refs/heads/${folderBranch}\n` : ''}`
        : `worktree ${slashes(MAIN)}\nHEAD ${OLDER}\nbranch refs/heads/master\n`
    if (/(^| )rev-parse /.test(line)) {
      const refs = args.slice(args.indexOf('rev-parse') + 1).filter((a) => !a.startsWith('-'))
      return refs
        .map((ref) => {
          if (!remoteRef(ref) && !ref.endsWith('@{u}') && !ref.endsWith('@{upstream}')) return head
          if (!pushed) throw new Error(`fatal: ambiguous argument 'origin/${BRANCH}'`)
          return remote
        })
        .map((sha) => `${sha}\n`)
        .join('')
    }
    if (/(^| )diff /.test(line)) return changed
    return ''
  }
  const responses = {
    git,
    'pnpm install --config.confirm-modules-purge=false': '',
    'pnpm --filter @workampo/marketing build': '',
    'pnpm --filter @workampo/web build': '',
    node: (args) => {
      if (!args.includes('execute')) return ''
      const names = /shard/i.test(args.join(' ')) ? applied.shard : applied.global
      return JSON.stringify([
        { results: names.map((name, id) => ({ id, name, applied_at: '2026-11-17 10:00:00' })) },
      ])
    },
    cmd: '',
    'xdg-open': '',
    'gh pr list': [{ number: 30 }],
    'gh api repos/worKampo/workampo/issues/': commentsOf([
      { number: 9, comments: comments.issue ?? [] },
      { number: 30, comments: comments.pr ?? [] },
    ]),
  }
  const answers = [...serving]
  const io = {
    env: {},
    platform: 'linux',
    calls,
    envs,
    output,
    warnings,
    writes,
    removed: [],
    spawned: [],
    spawnedEnvs: [],
    isInteractive: false,
    log: (text) => output.push(text),
    warn: (text) => warnings.push(text),
    now: () => new Date('2026-11-18T10:42:00Z'),
    exists: (path) => {
      const p = slashes(path)
      if (p.endsWith('workspace.local.yaml')) return false
      if (p.endsWith('.wrangler/verify/.seeded')) return folder && database === 'seeded'
      if (p.endsWith('.wrangler/verify')) return folder && database !== 'none'
      if (p === TICKET || p.startsWith(`${TICKET}/`)) return folder
      if (p === TICKET2 || p.startsWith(`${TICKET2}/`)) return folder && second
      return false
    },
    readFile: (path) => {
      if (running && slashes(path) === markAt) return JSON.stringify(running)
      throw Object.assign(new Error(`ENOENT: ${path}`), { code: 'ENOENT' })
    },
    writeFile: (path, text) => {
      writes[slashes(path)] = text
    },
    list: (dir) =>
      branchMigrations.flatMap((name) => {
        const parts = name.split('/')
        for (let i = parts.length - 1; i > 0; i--)
          if (slashes(dir).endsWith(parts.slice(0, i).join('/'))) return [parts.slice(i).join('/')]
        return []
      }),
    remove: (path) => io.removed.push(slashes(path)),
    isServing: async () => (answers.length > 0 ? answers.shift() : after),
    isListening: async (port) => listening.includes(port),
    sleep: async () => {},
    spawnDetached: (command, options) => {
      io.spawned.push([command, ...options.args, options.cwd].map(slashes))
      io.spawnedEnvs.push(options.env)
      return 4242 + io.spawned.length - 1
    },
    // biome-ignore lint/complexity/useMaxParams: io.run keeps execFileSync's (file, args, options).
    run: (command, args, options) => {
      calls.push([command, ...args])
      if (options?.env) envs.push(options.env)
      const key = [command, ...args].join(' ')
      const match = Object.keys(responses)
        .filter((prefix) => key.startsWith(prefix))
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
