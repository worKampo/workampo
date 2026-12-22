// Note 618: a ticket folder that changes ticket loses what the ticket before left in its .work/.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { slashes, TICKET_DIR } from '../../_shared/work-test-support.mjs'
import { fakeIo } from '../../test-support/fake-io.mjs'
import { PROGRESS } from '../../test-support/fixtures.mjs'
import { switchFolder } from './switch-folder.mjs'

const DIR = slashes(TICKET_DIR)
const BRANCH = 'feature/15-invite-by-email'
const LEFT = {
  [`${DIR}/.work/plan.md`]: 'PRD #3 · Ticket #12\n\nDesign.',
  [`${DIR}/.work/tasks.md`]: '# Tasks\n',
  [`${DIR}/.work/pr-12.md`]: 'feat: other\n\nx',
  [`${DIR}/.work/passes-12.md`]: `Reviewer pass: clean at ${'a'.repeat(40)}\n`,
  [`${DIR}/.work/pr-15.md`]: 'feat: invite by email\n\nAdds invitations.',
  [`${DIR}/.work/screens-12/tree-desktop-light-app.png`]: 'png',
}

function run({ current, files = LEFT, versioned = [], dryRun = false }) {
  const io = fakeIo(
    {
      'git cat-file -e': (args) => {
        if (versioned.some((file) => args.at(-1).endsWith(`:${file}`))) return ''
        throw new Error('missing')
      },
    },
    { files },
  )
  const [removed, acts, order] = [[], [], []]
  io.remove = (path) => {
    removed.push(slashes(path).replace(`${DIR}/`, ''))
    order.push('remove')
  }
  const act = (command, args) => {
    acts.push([command, ...args].join(' '))
    order.push(acts.at(-1))
  }
  switchFolder(io, { folder: { dir: DIR, current }, branch: BRANCH, number: 15, act, dryRun })
  return { removed, acts, order }
}

test('a folder that comes from another ticket loses its temporaries and its named files', () => {
  const { removed, acts, order } = run({ current: 'feature/12-other' })
  assert.deepEqual(acts.slice(0, 1), [`git -C ${DIR} switch ${BRANCH}`])
  assert.deepEqual(order.slice(0, 2), ['remove', 'remove'])
  assert.equal(order.at(-2), `git -C ${DIR} switch ${BRANCH}`)
  assert.deepEqual(removed.sort(), [
    '.work/PROGRESS.md',
    '.work/passes-12.md',
    '.work/plan.md',
    '.work/pr-12.md',
    '.work/screens-12',
    '.work/tasks.md',
  ])
})

test("a folder already on the ticket's branch keeps its plan, even with no progress", () => {
  assert.deepEqual(run({ current: BRANCH }).removed.sort(), [
    '.work/passes-12.md',
    '.work/pr-12.md',
    '.work/screens-12',
  ])
})

test("the folder's progress, when there is one, says whose the temporaries are", () => {
  const files = { ...LEFT, [`${DIR}/.work/PROGRESS.md`]: PROGRESS }
  assert.ok(run({ current: BRANCH, files }).removed.includes('.work/plan.md'))
  const own = { ...LEFT, [`${DIR}/.work/PROGRESS.md`]: PROGRESS.replace('#9 ', '#15 ') }
  assert.ok(!run({ current: 'master', files: own }).removed.includes('.work/plan.md'))
})

test('what the old or the new branch versions is left to the switch', () => {
  const old = run({ current: 'feature/12-other', versioned: ['.work/tasks.md'] })
  assert.ok(!old.removed.includes('.work/tasks.md'))
})

test('what the branch versions stays, and a dry run removes nothing', () => {
  const versioned = run({ current: 'master', versioned: ['.work/plan.md'] })
  assert.ok(!versioned.removed.includes('.work/plan.md'))
  assert.deepEqual(run({ current: 'master', dryRun: true }).removed, [])
})
