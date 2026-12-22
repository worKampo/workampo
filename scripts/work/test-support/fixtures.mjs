import { trustedAuthors } from '../github-cli/github-cli.mjs'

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
  work: { unorderedPrds: [384, 390] },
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

export const ISSUE_15 = {
  number: 15,
  title: 'Invitar por email a los miembros',
  url: 'https://github.com/worKampo/workampo/issues/15',
  labels: [{ name: 'size:M' }, { name: 'type:feature' }, { name: 'area:companies' }],
  body: 'PRD #12\n\nIntent',
  state: 'OPEN',
}
export const BRANCH_15 = 'feature/15-invitar-por-email-a-los-miembros'
