// The default responses of the `pr()` tests: identity, the ticket, `pnpm check`, git and the reads
// of ticket 354 (fetch, diff against master, CodeRabbit's recent comments).
import { IDENTITY } from '../test-support/fake-io.mjs'
import { BRANCH_15, ISSUE_15, PROGRESS } from '../test-support/fixtures.mjs'

export const REPO = 'repos/worKampo/workampo'
export const FETCH =
  'git fetch https://github.com/worKampo/workampo.git refs/heads/master:refs/remotes/origin/master'
export const DIFF = 'git diff --name-only origin/master...HEAD'
export const RECENT = `gh api ${REPO}/issues/comments?sort=updated&direction=desc&per_page=100`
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
    [FETCH]: '',
    [DIFF]: `${changed.join('\n')}\n`,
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
    'gh project': new Error('missing project scope'),
  }
}
