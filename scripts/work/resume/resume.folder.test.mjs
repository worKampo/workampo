import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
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

// Plan of 2026-12-19: .work/ is git-ignored, so before the PR the folder's progress is the current one.
const folderProgressIo = (progress, extra = {}) =>
  fakeIo(
    {
      ...workspaceGit({ ticket: { branch: BRANCH_9 } }),
      'git status --porcelain': '',
      'gh issue list': ISSUES,
      'gh pr list': PRS,
      [COMMENTS]: commentsOf([...ISSUES, ...PRS]),
      'gh project item-list': { items: BOARD },
      'git for-each-ref': `${BRANCH_9}\n`,
      'git show': new Error('missing'),
      'git branch --show-current': 'master\n',
      'git cat-file': new Error('missing'),
    },
    {
      files: { ...ticketFolderFiles(), [`${TICKET}/.work/PROGRESS.md`]: progress, ...extra },
    },
  )

test("resume: without a PR it reads the folder's progress of the ticket, with its Next line", async () => {
  const io = folderProgressIo(PROGRESS, { [`${TICKET}/.work/tasks.md`]: '# Tasks\n' })
  await resume(io, { args: { numbers: [9], dryRun: false }, config: CONFIG })
  const out = io.output.join('\n')
  assert.match(out, /\.work\/PROGRESS\.md in the ticket folder/)
  assert.match(out, /Next: wave 2 \(T2, T5\)/)
  assert.match(out, /\.work\/tasks\.md/)
})

test("resume: another ticket's progress left in the folder is not read", async () => {
  const other = PROGRESS.replace('Ticket #9 automation', 'Ticket #7 older')
  const io = folderProgressIo(other, { [`${TICKET}/.work/tasks.md`]: '# Tasks\n' })
  await resume(io, { args: { numbers: [9], dryRun: false }, config: CONFIG })
  const out = io.output.join('\n')
  assert.doesNotMatch(out, /in the ticket folder/)
  assert.doesNotMatch(out, /Next: wave 2/)
})
