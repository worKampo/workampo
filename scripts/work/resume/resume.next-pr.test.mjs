import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  inOrder,
  joined,
  slashes,
  TICKET_DIR,
  ticketFolderFiles,
  workspaceGit,
} from '../_shared/work-test-support.mjs'
import { fakeIo } from '../test-support/fake-io.mjs'
import {
  BOARD,
  COMMENTS,
  CONFIG,
  commentsOf,
  ISSUES,
  PROGRESS,
  PRS,
} from '../test-support/fixtures.mjs'
import { resume } from './resume.mjs'

const TICKET = slashes(TICKET_DIR)
const BRANCH_9 = 'feature/9-automation'

// Ticket 496: the next PR of a ticket whose last PR merged while the issue carries pr:more.
const REMOVAL = 'abc123'
const SHA = 'f00dfeed'
const MORE_ISSUES = ISSUES.map((issue) =>
  issue.number === 9 ? { ...issue, labels: [...issue.labels, { name: 'pr:more' }] } : issue,
)
const MERGED = { number: 50, state: 'MERGED', headRefOid: SHA, isCrossRepository: false }
const HEAD_9 = `gh pr list --repo worKampo/workampo --head ${BRANCH_9}`
const nextPrIo = ({
  issues = MORE_ISSUES,
  lastPr = MERGED,
  ticket = { branch: 'master' },
  remote = false,
  tip = SHA,
  removal = `${REMOVAL}\n`,
  ancestor = true,
} = {}) =>
  fakeIo(
    {
      ...workspaceGit({ ticket }),
      'git status --porcelain': '',
      'gh issue list': issues,
      'gh pr list': PRS,
      [HEAD_9]: lastPr ? [lastPr] : [],
      [COMMENTS]: commentsOf([...issues, ...PRS]),
      'gh project item-list': { items: BOARD },
      'git for-each-ref': `${BRANCH_9}\n`,
      'git show': new Error('missing'),
      [`git show ${REMOVAL}^:.work/PROGRESS.md`]: PROGRESS,
      'git branch --show-current': 'master\n',
      'git cat-file': new Error('missing'),
      [`git cat-file -e ${REMOVAL}^:.work/tasks.md`]: '',
      [`git cat-file -e ${REMOVAL}^:.work/PROGRESS.md`]: '',
      'git fetch': '',
      'git switch': '',
      'git checkout': '',
      [`git rev-parse --verify --quiet refs/remotes/origin/${BRANCH_9}`]: remote
        ? 'deadbeef\n'
        : new Error('missing'),
      [`git rev-parse refs/heads/${BRANCH_9}`]: `${tip}\n`,
      'git log': removal,
      [`git merge-base --is-ancestor ${SHA} refs/heads/${BRANCH_9}`]: ancestor
        ? ''
        : new Error('not an ancestor'),
    },
    { files: ticket ? ticketFolderFiles() : {} },
  )
const resumeNext = (io, dryRun = false) =>
  resume(io, { args: { numbers: [9], dryRun }, config: CONFIG })
const changes = (io) =>
  joined(io).filter((c) => / (switch|checkout|worktree add|fetch)( |$)|pnpm install/.test(c))

test('resume with pr:more and a merged last PR rebuilds the branch on origin/master and restores .work/', async () => {
  const io = nextPrIo()
  await resumeNext(io)
  const lines = joined(io)
  assert.ok(
    inOrder(lines, [
      'git fetch --prune https://github.com/worKampo/workampo.git +refs/heads/*:refs/remotes/origin/*',
      `git -C ${TICKET} switch --no-track -C ${BRANCH_9} origin/master`,
      `git -C ${TICKET} checkout ${REMOVAL}^ -- .work`,
    ]),
    lines.join('\n'),
  )
  assert.ok(lines.some((c) => c.startsWith('pnpm install')))
  const out = io.output.join('\n')
  assert.match(out, /last PR of #9 merged[\s\S]*origin\/master[\s\S]*restored/)
  assert.match(out, /2\. \.work\/PROGRESS\.md:\n {3}# Progress/)
  assert.match(out, /4\. \.work\/tasks\.md\n/)
  assert.match(out, /Continue from Next: wave 2/)
})

test('resume of a missing ticket folder adds it as a worktree on a branch reset to origin/master', async () => {
  const io = nextPrIo({ ticket: null })
  await resumeNext(io)
  assert.ok(
    inOrder(joined(io), [
      'git worktree prune',
      `git worktree add --no-track -B ${BRANCH_9} ${TICKET} origin/master`,
    ]),
    joined(io).join('\n'),
  )
})

test('resume stops, changing nothing, while the branch is still on origin', async () => {
  const io = nextPrIo({ remote: true })
  await assert.rejects(resumeNext(io), /still on origin/)
  assert.deepEqual(
    changes(io).filter((c) => !c.startsWith('git fetch')),
    [],
  )
})

test('resume stops when the local branch holds more than the merged PR', async () => {
  const io = nextPrIo({ tip: 'other' })
  await assert.rejects(resumeNext(io), /not at the head of its merged PR #50/)
  assert.deepEqual(
    changes(io).filter((c) => !c.startsWith('git fetch')),
    [],
  )
})

test('resume without the label, or with the last PR not merged, behaves as before', async () => {
  for (const options of [{ issues: ISSUES }, { lastPr: { ...MERGED, state: 'CLOSED' } }]) {
    const io = nextPrIo(options)
    await resumeNext(io)
    assert.ok(joined(io).includes(`git -C ${TICKET} switch ${BRANCH_9}`), joined(io).join('\n'))
    assert.ok(!joined(io).some((c) => /--no-track|git fetch|checkout/.test(c)))
  }
})

test('resume with the last PR merged and pr:more refuses uncommitted changes in the folder, also on the branch', async () => {
  for (const branch of ['master', BRANCH_9]) {
    const io = nextPrIo({ ticket: { branch, dirty: ' M a.mjs\n' } })
    await assert.rejects(resumeNext(io), /uncommitted/)
    assert.ok(!joined(io).some((c) => /switch|checkout|worktree add|pnpm install/.test(c)))
  }
})

test('resume --dry-run for the next PR prints the commands and runs none', async () => {
  const io = nextPrIo()
  await resumeNext(io, true)
  const out = slashes(io.output.join('\n'))
  assert.match(
    out,
    /Would run: git fetch --prune https:\/\/github\.com\/worKampo\/workampo\.git \+refs\/heads\/\*:refs\/remotes\/origin\/\*/,
  )
  assert.match(out, new RegExp(`Would run: git -C ${TICKET} switch --no-track -C ${BRANCH_9}`))
  assert.deepEqual(changes(io), [])
})

test('a second resume after the next part was prepared resumes normally and does not refuse', async () => {
  const io = nextPrIo({ tip: 'rebuilt', ancestor: false, ticket: { branch: BRANCH_9 } })
  await resumeNext(io)
  assert.ok(!joined(io).some((c) => /--no-track|git fetch|checkout|worktree add/.test(c)))
  assert.match(io.output.join('\n'), /Continue from Next/)
})
