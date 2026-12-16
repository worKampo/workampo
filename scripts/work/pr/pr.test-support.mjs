// The default responses of the `pr()` tests: identity, the ticket, `pnpm check`, git and the reads
// of ticket 354 (fetch, diff against master, CodeRabbit's recent comments).
import { fakeIo, IDENTITY } from '../test-support/fake-io.mjs'
import { BRANCH_15, ISSUE_15, PROGRESS } from '../test-support/fixtures.mjs'

export const REPO = 'repos/worKampo/workampo'
export const FETCH =
  'git fetch https://github.com/worKampo/workampo.git refs/heads/master:refs/remotes/origin/master'
export const DIFF = 'git diff --name-only -z origin/master...HEAD'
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
    [RECENT]: recent,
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
