import { trustedAuthors } from './github-cli.mjs'

export const CONFIG = {
  github: {
    organization: 'worKampo',
    repository: 'worKampo/workampo',
    board: 'https://github.com/orgs/worKampo/projects/1',
    account: 'workampo-dev',
    commitEmail: '1+workampo-dev@users.noreply.github.com',
    agentsApp: { name: 'workampo-agents' },
  },
}

export const PROGRESS = `# Progress

PRD #4 · Ticket #9 automation · Branch: feature/9-automation
Step: Build › Implement · wave 1 of 4
Done in this step: T1
In progress: T3
Next: wave 2 (T2, T5)
Waiting for human: —
Open questions: —
Updated: 2026-11-18`

export const ISSUES = [
  {
    number: 9,
    title: 'Process automation',
    url: 'https://github.com/worKampo/workampo/issues/9',
    labels: [{ name: 'size:L' }, { name: 'type:chore' }],
    body: '- [x] T1\n- [ ] T2\n- [X] T3',
    comments: [],
  },
  {
    number: 12,
    title: 'Invite by email',
    url: 'https://github.com/worKampo/workampo/issues/12',
    labels: [{ name: 'size:M' }],
    body: '',
    comments: [],
  },
  {
    number: 4,
    title: '[PRD] Team Working foundation',
    url: 'https://github.com/worKampo/workampo/issues/4',
    labels: [],
    body: '',
    comments: [
      {
        user: { login: 'workampo-agents[bot]', type: 'Bot' },
        body: '# Progress\nWaiting for human: approve the slicing',
      },
      { body: 'unrelated' },
    ],
  },
]

export const PRS = [
  {
    number: 40,
    title: 'feat: invite by email',
    url: 'https://github.com/worKampo/workampo/pull/40',
    headRefName: 'feature/12-invite-by-email',
    isDraft: false,
    reviews: [{ author: { login: 'workampo-dev' }, state: 'APPROVED' }],
    comments: [
      {
        user: { login: 'workampo-dev', type: 'User' },
        body: '## Progress\nStep: Review\nNext: person verifies\nWaiting for human: —',
      },
    ],
    statusCheckRollup: [{ status: 'COMPLETED', conclusion: 'SUCCESS' }],
  },
  {
    number: 41,
    title: 'chore(deps): update biome',
    url: 'https://github.com/worKampo/workampo/pull/41',
    headRefName: 'renovate/biome',
    isDraft: false,
    reviews: [],
    comments: [],
    statusCheckRollup: [],
  },
]

export const BOARD = [
  {
    status: 'Build',
    'espera a': 'Agente',
    content: { type: 'Issue', number: 9, repository: 'worKampo/workampo' },
  },
  { status: 'Ready', content: { type: 'Issue', number: 4, repository: 'worKampo/workampo' } },
  {
    status: 'Review',
    'espera a': 'Persona',
    content: { type: 'Issue', number: 12, repository: 'worKampo/workampo' },
  },
]

export function data({ board = BOARD } = {}) {
  return {
    repository: 'worKampo/workampo',
    authors: trustedAuthors(CONFIG),
    issues: ISSUES,
    prs: PRS,
    board,
    branches: new Map([[9, { branch: 'feature/9-automation', progress: PROGRESS }]]),
  }
}

// Serves `gh api repos/<repo>/issues/<n>/comments --paginate --jq .[]` for items that carry `comments`.
export const COMMENTS = 'gh api repos/worKampo/workampo/issues/'
export const commentsOf = (items) => (args) =>
  (items.find((item) => args[1].includes(`/issues/${item.number}/`))?.comments ?? [])
    .map((comment) => JSON.stringify(comment))
    .join('\n')

export const slashes = (path) => path.replaceAll('\\', '/')

export function fakeIo(responses, { env = {}, files = {} } = {}) {
  const calls = []
  const inputs = []
  const envs = []
  const output = []
  const warnings = []
  const writes = {}
  const io = {
    env,
    calls,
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
    readFile: (path) => {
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
    run: (command, args, options) => {
      calls.push([command, ...args])
      if (options?.input) inputs.push(options.input)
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
export const ISSUE_15 = {
  number: 15,
  title: 'Invitar por email a los miembros',
  url: 'https://github.com/worKampo/workampo/issues/15',
  labels: [{ name: 'size:M' }, { name: 'type:feature' }, { name: 'area:companies' }],
  body: 'PRD #12\n\nIntent',
  state: 'OPEN',
}
export const BRANCH_15 = 'feature/15-invitar-por-email-a-los-miembros'

const WRITE_CALLS = [
  'git switch',
  'git fetch',
  'git add',
  'git commit',
  'git rm',
  'git push',
  'gh issue develop',
  'gh issue close',
  'gh pr create',
  'gh pr comment',
  'gh project item-add',
  'gh project item-edit',
]
export const writeCalls = (io) =>
  io.calls.map((call) => call.join(' ')).filter((c) => WRITE_CALLS.some((w) => c.startsWith(w)))
