// The default responses of the `pr()` tests: identity, the ticket, `pnpm check`, git and the reads
// of ticket 354 (fetch, diff against master, CodeRabbit's recent comments).
import { fakeIo, IDENTITY } from '../test-support/fake-io.mjs'
import { BRANCH_15, ISSUE_15, PROGRESS } from '../test-support/fixtures.mjs'

export const REPO = 'repos/worKampo/workampo'
export const FETCH =
  'git fetch https://github.com/worKampo/workampo.git refs/heads/master:refs/remotes/origin/master'
export const DIFF = 'git diff --name-only -z origin/master...HEAD'
export const BEHIND = 'git rev-list --count HEAD..origin/master'
// The first page and the next: a key is a prefix, so `${RECENT}` answers every page alike.
export const RECENT = `gh api ${REPO}/issues/comments?sort=updated&direction=desc&per_page=100&since=2026-11-17T10:42:00Z&page=`
export const YAML = `language: es-ES
reviews:
  path_filters:
    - "!pnpm-lock.yaml"
    - "!**/worker-configuration.d.ts"
`

export const sources = (count) =>
  Array.from({ length: count }, (_, i) => `apps/api/src/file${i}.mjs`)

const noEdits = JSON.stringify({ data: { node: { userContentEdits: { nodes: [] } } } })

export function prResponses({ plan, tasks, changed = sources(3), recent = [] }) {
  return {
    ...IDENTITY,
    'git branch --show-current': `${BRANCH_15}\n`,
    'git status --porcelain': '',
    'gh issue view 15': ISSUE_15,
    [`gh api ${REPO}/issues/15/parent`]: '12\n',
    // Ticket 363: the body's Test plan links the issue's "Work log" comment when there is one.
    [`gh api ${REPO}/issues/15/comments`]: '',
    [FETCH]: '',
    [DIFF]: changed.map((file) => `${file}\0`).join(''),
    // Ticket 521: up to date with master unless a test says otherwise.
    [BEHIND]: '0\n',
    [RECENT]: recent,
    'pnpm install': '',
    'pnpm check': '',
    'git cat-file -e HEAD:': '',
    'git show HEAD:.work/PROGRESS.md': PROGRESS,
    'git show HEAD:.work/plan.md': plan,
    'git show HEAD:.work/tasks.md': tasks,
    'git rm': '',
    'git add': '',
    'git commit': '',
    'git push': '',
    'gh pr list': [],
    // Ticket 500: the machine account's labels, added by the App; the box's edit history.
    'gh api --method POST': '{}',
    'gh api graphql': noEdits,
    'gh pr create': 'https://github.com/worKampo/workampo/pull/50\n',
    'gh pr comment': '',
    // Ticket 496: `--part` adds the label pr:more (creating it if missing), the last PR removes it.
    'gh issue edit': '',
    'gh label create': '',
    'gh project': new Error('missing project scope'),
  }
}

// Like the real `io.run`: a visible command inherits stdout and returns null, nothing to read.
export function prFakeIo(responses, options) {
  const io = fakeIo(responses, options)
  const run = io.run
  // biome-ignore lint/complexity/useMaxParams: io.run keeps execFileSync's (file, args, options).
  io.run = (command, args, runOptions) => {
    const output = run(command, args, runOptions)
    return runOptions?.isVisible ? null : output
  }
  return io
}

// Ticket 500: CodeRabbit's "Trigger review" box in its summary comment (a real one, PR 506's).
export const BOX = 900
export const BOX_ID = 'e9bb8d72-00e8-4f67-9cb2-caf3b22574fe'
export const CODERABBIT_USER = { login: 'coderabbitai[bot]', type: 'Bot' }
export const boxBody = (isTicked = false) =>
  [
    'Walkthrough of the changes.',
    '',
    '<!-- This is an auto-generated comment: skip review by coderabbit.ai -->',
    '',
    '> [!IMPORTANT]',
    `> - [${isTicked ? 'x' : ' '}] <!-- {"checkboxId":"${BOX_ID}"} --> Trigger review`,
    '> ',
    '> This repository does not receive automatic reviews because it has fewer than 10 stars.',
    '>',
    '> - [ ] <!-- {"checkboxId":"other"} --> Another option',
    '',
    '<!-- end of auto-generated comment: skip review by coderabbit.ai -->',
  ].join('\n')
export const boxComment = ({ isTicked = false, user = CODERABBIT_USER, id = BOX } = {}) => ({
  id,
  node_id: `IC_box${id}`,
  user,
  created_at: '2026-11-18T10:41:00Z',
  updated_at: '2026-11-18T10:41:00Z',
  body: boxBody(isTicked),
})
export const lines = (items) => items.map((item) => JSON.stringify(item)).join('\n')
export const edit = (login, at) => ({
  editedAt: at,
  editor: { login, __typename: login === 'workampo-dev' ? 'User' : 'Bot' },
})
export const history = (edits) =>
  JSON.stringify({ data: { node: { userContentEdits: { nodes: edits } } } })

// The responses of a PR number `pr` whose comments are `comments`: the re-read of the box comment
// (the whole comment, or its body when a --jq asks for it) and the history of its edits.
export function boxResponses({
  pr = 50,
  comments,
  edits = [],
  reread,
  patch = '{}',
  reviews = '',
}) {
  const box = comments.find((c) => c.body?.includes('Trigger review')) ?? boxComment()
  return {
    [`gh api ${REPO}/issues/${pr}/comments`]: lines(comments),
    [`gh api ${REPO}/pulls/${pr}/reviews`]: reviews,
    [`gh api ${REPO}/issues/comments/${BOX}`]: (args) => {
      const body = reread ?? box
      return args.includes('--jq') ? body.body : JSON.stringify(body)
    },
    [`gh api --method PATCH ${REPO}/issues/comments/${BOX}`]: patch,
    'gh api graphql': edits instanceof Error ? edits : history(edits),
  }
}

const pairs = (io) => io.calls.map((call, i) => ({ call, text: call.join(' '), ...io.options[i] }))
export const patches = (io) => pairs(io).filter((p) => p.text.includes('--method PATCH'))
// The App's "@coderabbitai review": a PR comment or an API post, the text as an argument or on stdin.
export const requestPosts = (io) =>
  pairs(io).filter(
    (p) =>
      !p.text.includes('PATCH') &&
      (p.call[1] === 'pr' || p.text.includes('--method POST')) &&
      (p.input?.trim() === '@coderabbitai review' ||
        p.call.some((a) => a === '@coderabbitai review' || a === 'body=@coderabbitai review') ||
        /"body":\s*"@coderabbitai review"/.test(p.input ?? '')),
  )
