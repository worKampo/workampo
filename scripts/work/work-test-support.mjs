import { resolve } from 'node:path'
import { trustedAuthors } from './github-cli.mjs'

// Fake defaults of project.yaml `workspace:`: never the real folder names, which the local-path check rejects.
export const WORKSPACE = {
  ticket: '../wip-folder',
  prototype: '../design-proto',
  reference: '../old-project',
}

export const CONFIG = {
  github: {
    organization: 'worKampo',
    repository: 'worKampo/workampo',
    board: 'https://github.com/orgs/worKampo/projects/1',
    account: 'workampo-dev',
    commitEmail: '1+workampo-dev@users.noreply.github.com',
    agentsApp: { name: 'workampo-agents' },
  },
  workspace: WORKSPACE,
}

// The main folder (the one that holds the git common dir) and the `ticket` folder of CONFIG.
export const MAIN = resolve('/dev/repo-main')
export const TICKET_DIR = resolve(MAIN, WORKSPACE.ticket)
export const COMMON_DIR = 'git rev-parse --path-format=absolute --git-common-dir'
// Answers COMMON_DIR the way git does on every platform: forward slashes, a trailing newline.
export const commonDirAt = (main = MAIN) => ({ [COMMON_DIR]: `${slashes(main)}/.git\n` })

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

// Serves `gh api graphql` for the comments of issues and PRs: one document per query, whose kind is
// read from the query text (`pullRequests(` or `issues(`), one page, no `--jq`. Authors come as GraphQL
// gives them: `__typename` is Bot, User, Mannequin..., and a bot's login has no `[bot]` suffix.
export const GRAPHQL = 'gh api graphql'
export const graphqlComment = ({ id, login, type, body }) => ({
  databaseId: id,
  url: `https://github.com/worKampo/workampo/issues/1#issuecomment-${id}`,
  createdAt: '2026-11-18T10:00:00Z',
  body,
  author: { __typename: type, login },
})
export const graphqlComments =
  ({ issues = [], prs = [] }) =>
  (args) => {
    const kind = args.join(' ').includes('pullRequests(') ? 'pullRequests' : 'issues'
    const nodes = (kind === 'issues' ? issues : prs).map((item) => ({
      number: item.number,
      comments: { nodes: item.comments ?? [], pageInfo: { hasNextPage: false, endCursor: null } },
    }))
    return {
      data: {
        repository: { [kind]: { nodes, pageInfo: { hasNextPage: false, endCursor: null } } },
      },
    }
  }

// Docs of the reading lines of start and resume (ticket 268). Line numbers, for the size M with area:companies:
// cycle.md Flow by size 5-8 (the ### belongs to it), Steps 3-4, Mandatory stops 9-10, Loops 11-12, PR review 13-14.
const lines = (...text) => `${text.join('\n')}\n`
export const READING_FILES = {
  'docs/process/cycle.md': lines(
    '# Cycle',
    '',
    '## Steps',
    'step text',
    '## Flow by size',
    'flow text',
    '### Detail',
    'more',
    '## Mandatory stops',
    'stops',
    '## Loops',
    'loops',
    '## PR review',
    'review',
  ),
  'docs/procedures/work.md': lines('# Work', '## Verify', 'v', '## Review', 'r', 'r2'),
  'docs/learnings.md': lines(
    '# Learnings',
    '## General',
    'g',
    '## access',
    'a',
    '## companies',
    'c',
  ),
  'docs/agents/orchestrator.md': lines(
    '# Orchestrator',
    '## When to launch a subagent',
    'x',
    '## Waves',
    'w',
    '## Brief',
    'b',
  ),
}
export const READING_ALL_SIZES = [
  'docs/process/cycle.md:5-8 Flow by size',
  'docs/process/cycle.md:9-10 Mandatory stops',
  'docs/process/cycle.md:13-14 PR review',
  'docs/procedures/work.md:4-6 Review',
  'docs/learnings.md:2-3 General',
]
export const READING_M_EXTRA = [
  'docs/process/cycle.md:3-4 Steps',
  'docs/process/cycle.md:11-12 Loops',
  'docs/agents/orchestrator.md:2-3 When to launch a subagent',
  'docs/agents/orchestrator.md:4-5 Waves',
  'docs/agents/orchestrator.md:6-7 Brief',
]
export const READING_COMPANIES = 'docs/learnings.md:6-7 companies'

export const slashes = (path) => path.replaceAll('\\', '/')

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

/**
 * git answers of the main folder and the `ticket` folder (TICKET_DIR), keyed on `git -C <dir>`.
 * ticket: null when the folder is missing (its branch and status cannot be read; once
 * `worktree add` creates it, other commands there succeed), else its branch and status, and
 * `ticket.gitDir` the git dir it reports (default: a linked worktree of the main folder's repo).
 * Any other `git -C <main>` call (fetch, merge-base, merge) succeeds with no output.
 */
export function workspaceGit({ mainBranch = 'master', mainStatus = '', ticket = null } = {}) {
  const main = slashes(MAIN)
  const dir = slashes(TICKET_DIR)
  const missing = new Error(`fatal: cannot change to '${dir}'`)
  const gitDir = ticket?.gitDir ?? `${main}/.git/worktrees/wip-folder`
  return {
    ...commonDirAt(),
    [`git -C ${main}`]: '',
    [`git -C ${main} branch --show-current`]: `${mainBranch}\n`,
    [`git -C ${main} status --porcelain`]: mainStatus,
    [`git -C ${dir}`]: '',
    [`git -C ${dir} rev-parse --path-format=absolute --git-common-dir`]: ticket
      ? `${ticket.commonDir ?? `${main}/.git`}\n${gitDir}\n`
      : missing,
    [`git -C ${dir} branch --show-current`]: ticket ? `${ticket.branch}\n` : missing,
    [`git -C ${dir} status --porcelain`]: ticket ? (ticket.dirty ?? '') : missing,
    'git worktree': '',
    'git branch --no-track': '',
    'pnpm install': '',
  }
}

// fakeIo `files` that make the `ticket` folder exist.
export const ticketFolderFiles = () => ({
  [slashes(TICKET_DIR)]: '',
  [`${slashes(TICKET_DIR)}/.git`]: 'gitdir: ../repo-main/.git/worktrees/wip-folder\n',
})

// Calls as text with slashes normalized.
export const joined = (io) => io.calls.map((call) => slashes(call.join(' ')))

// Calls as text with `-C <main folder>` dropped: there or in the current folder is the same here.
export const inMain = (io) =>
  joined(io).map((line) => line.replace(`git -C ${slashes(MAIN)} `, 'git '))

// Whether `expected` appears in `lines` in this order, other lines between allowed.
export function inOrder(lines, expected) {
  let at = 0
  for (const line of lines) if (line === expected[at]) at++
  return at === expected.length
}

// The `-C`, `--dir` or cwd a call ran in, slashes normalized.
export function ranIn(io, index) {
  const call = io.calls[index]
  const flag = call.findIndex((arg) => arg === '-C' || arg === '--dir')
  const dir = flag >= 0 ? call[flag + 1] : io.options[index]?.cwd
  return dir === undefined ? undefined : slashes(String(dir))
}
