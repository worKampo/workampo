// The fakes of the `pnpm work merge` tests: every gate green by default, each case breaks one. The
// fake answers the GitHub endpoints `review` reads (review.test-support.mjs) and the git reads of the
// running checkout (master's) and of the PR's head. A refusal throws; `runMerge` reads what was
// printed or thrown.
import {
  CODERABBIT,
  fakeIo,
  HEAD,
  lines,
  prResponses,
  REPO,
} from '../review/review.test-support.mjs'
import { merge } from './merge.mjs'

export { CODERABBIT, HEAD, lines, REPO }

export const MASTER = 'a'.repeat(40)
export const BASE = 'b'.repeat(40)
const REMOTE = 'https://github.com/worKampo/workampo.git'
export const FETCH_MASTER = `git fetch ${REMOTE} refs/heads/master:refs/remotes/origin/master`
export const FETCH_PR = `git fetch ${REMOTE} refs/pull/7/head`
export const DIFF = `git diff --name-status -z -M --no-textconv ${MASTER}...${HEAD}`

export const APP = { login: 'workampo-agents[bot]', type: 'Bot' }
export const NO_CUSTOMERS = {
  github: {
    repository: 'worKampo/workampo',
    account: 'workampo-dev',
    agentsApp: { name: 'workampo-agents' },
  },
  work: { noCustomers: true },
}
export const INLINE = {
  id: 101,
  user: CODERABBIT,
  path: 'scripts/work/work.mjs',
  line: 10,
  body: '**Minor**\n\n**Rename it.**',
}
export const ANSWER = {
  id: 102,
  in_reply_to_id: 101,
  user: APP,
  body: 'Fixed in abc1234: renamed.',
}
export const PASS = {
  id: 9,
  user: APP,
  created_at: '2026-12-14T11:00:00Z',
  body: `Reviewer pass: clean at ${HEAD}`,
}
export const SECURITY_PASS = { ...PASS, id: 10, body: `Reviewer pass (security): clean at ${HEAD}` }
export const REVIEW = { id: 1, user: CODERABBIT, state: 'COMMENTED', body: 'Walkthrough.' }
export const CODEQL_RUN = {
  name: 'CodeQL',
  app: { slug: 'github-advanced-security' },
  status: 'completed',
  conclusion: 'success',
}
// `check` and `check-pr` are the contexts .github/rulesets/master-checks.json requires.
export const GREEN = [
  { name: 'ci', status: 'completed', conclusion: 'success' },
  { name: 'check', status: 'completed', conclusion: 'success' },
  { name: 'check-pr', status: 'completed', conclusion: 'success' },
  { name: 'CodeRabbit', status: 'completed', conclusion: 'success' },
  CODEQL_RUN,
]
// Renovate's suite stays queued with no run on every commit, as it does on this repo.
export const SUITES = [
  {
    id: 1,
    app: { slug: 'github-actions' },
    status: 'completed',
    conclusion: 'success',
    latest_check_runs_count: 2,
  },
  {
    id: 2,
    app: { slug: 'renovate' },
    status: 'queued',
    conclusion: null,
    latest_check_runs_count: 0,
  },
]
export const ALERT = {
  number: 3,
  rule: { id: 'js/x', severity: 'error' },
  most_recent_instance: { location: { path: 'a.mjs', start_line: 1 } },
}
export const DOC = 'modules/_core/docs/companies.md'

// `git diff --name-status -z`: a path is a modified file; `{ status, path, from }` an added,
// deleted or renamed one.
const nameStatus = (files) =>
  files
    .map((f) => {
      if (typeof f === 'string') return `M\0${f}\0`
      return f.from ? `${f.status}\0${f.from}\0${f.path}\0` : `${f.status}\0${f.path}\0`
    })
    .join('')

// `git cat-file blob <rev>:<path>`: `contents[path][side]`, a fixed text when not given, an error
// when null (absent on that side).
const blob = (contents, side) => (args) => {
  const spec = args.at(-1)
  const path = spec.slice(spec.indexOf(':') + 1)
  const text = contents[path]?.[side]
  if (text === undefined) return `${side} of ${path}\n`
  if (text === null) throw new Error(`git cat-file failed: path '${path}' does not exist`)
  return text
}

// #505: `git ls-tree -z <head> -- <path>`, the head mode of a file: `modes[path]`, else 100644 for
// a file the diff keeps at the head; nothing for one it deletes or renames away.
const headMode =
  ({ files, contents, modes }) =>
  (args) => {
    const path = args.at(-1)
    const gone = files.some((f) => f.from === path || (f.status === 'D' && f.path === path))
    const mode = modes[path] ?? (gone || contents[path]?.after === null ? null : '100644')
    return mode ? `${mode} blob h-${path}\t${path}\0` : ''
  }

// `git ls-tree -r --name-only -z <rev>`: the paths of a tree; by default the diff's own paths.
const TREE = 'git ls-tree -r --name-only -z'
const diffPaths = (files) => files.flatMap((f) => (typeof f === 'string' ? [f] : [f.path, f.from]))
const tree = (paths) =>
  paths
    .filter(Boolean)
    .map((path) => `${path}\0`)
    .join('')

export function mergeIo({
  checks = GREEN,
  suites = SUITES,
  threads = [INLINE, ANSWER],
  issueComments = [PASS],
  reviews = [REVIEW],
  alerts = '',
  labels = ['size:M', 'type:chore'],
  files = [DOC],
  contents = {},
  modes = {},
  trees = {},
  behind = '0',
  base = 'master',
  status = '',
  head = MASTER,
  fetched = HEAD,
  overrides = {},
} = {}) {
  const responses = prResponses({ checks, issueComments, alerts, labels })
  Object.assign(responses, {
    [FETCH_MASTER]: '',
    'git status --porcelain': status,
    'git rev-parse HEAD': `${head}\n`,
    'git rev-parse refs/remotes/origin/master': `${MASTER}\n`,
    [FETCH_PR]: '',
    'git rev-parse FETCH_HEAD': `${fetched}\n`,
    [`git merge-base ${MASTER} ${HEAD}`]: `${BASE}\n`,
    [DIFF]: nameStatus(files),
    [`git cat-file blob ${BASE}:`]: blob(contents, 'before'),
    [`git cat-file blob ${HEAD}:`]: blob(contents, 'after'),
    [`git ls-tree -z ${HEAD} -- `]: headMode({ files, contents, modes }),
    [`${TREE} ${HEAD}`]: tree(trees.head ?? diffPaths(files)),
    [`${TREE} ${MASTER}`]: tree(trees.master ?? diffPaths(files)),
    [`gh api ${REPO}/pulls/7/comments`]: lines(threads),
    [`gh api ${REPO}/pulls/7/reviews`]: lines(reviews),
    [`gh api ${REPO}/pulls/7 --jq .base.ref`]: `${base}\n`,
    [`gh api ${REPO}/compare/master...${HEAD}`]: `${behind}\n`,
    [`gh api ${REPO}/commits/${HEAD}/check-suites`]: lines(suites),
    [`gh api --method PUT ${REPO}/pulls/7/merge`]: '{}',
  })
  // The `.diff` media type is not read any more: the diff is git's, at the fetched head.
  delete responses[`gh api ${REPO}/pulls/7 -H Accept: application/vnd.github.diff`]
  delete responses[`gh api ${REPO}/pulls/7/files`]
  return fakeIo({ ...responses, ...overrides })
}

export const merges = (io) =>
  io.calls.some((c) => {
    const line = c.join(' ')
    return line.startsWith('gh pr merge') || /PUT .*pulls\/7\/merge/.test(line)
  })

// What the command printed or threw, whichever way it refuses.
export async function runMerge(io, config = NO_CUSTOMERS) {
  try {
    await merge(io, { args: { numbers: [7] }, config })
  } catch (error) {
    io.output.push(error.message)
  }
  return io.output.join('\n')
}
