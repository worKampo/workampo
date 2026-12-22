import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseArgs } from '../work-args/work-args.mjs'
import { checkReviewArgs, review } from './review.mjs'
import { CONFIG, fakeIo, prResponses, REPO } from './review.test-support.mjs'

const posts = (io) => io.calls.filter((call) => call.includes('POST'))

test('review: --reply without the App token posts nothing', async () => {
  const io = fakeIo(prResponses())
  io.env = {}
  const args = { numbers: [7], reply: '101', notApplicable: 'out of scope' }

  await assert.rejects(review(io, { args, config: CONFIG }), /agents' App/)
  assert.deepEqual(posts(io), [])
})

test('review: --reply refuses a commit that is not on the PR and posts nothing', async () => {
  const io = fakeIo(prResponses())
  const args = { numbers: [7], reply: '101', commit: 'deadbee', text: 'Keep a mark' }

  const replying = review(io, { args, config: CONFIG })

  await assert.rejects(replying, /Commit deadbee is not on PR #7 on GitHub: push it first/)
  assert.deepEqual(posts(io), [])
})

test('review: --reply with a pushed commit posts "Fixed in" in the thread', async () => {
  const io = fakeIo(prResponses())
  const args = { numbers: [7], reply: '101', commit: 'C0F6638', text: 'the seed writes a mark' }

  await review(io, { args, config: CONFIG })

  assert.deepEqual(posts(io), [
    [
      'gh',
      'api',
      '--method',
      'POST',
      `${REPO}/pulls/7/comments/101/replies`,
      '-f',
      'body=Fixed in C0F6638: the seed writes a mark',
    ],
  ])
})

test('review: --not-applicable posts the reason without reading the commits', async () => {
  const io = fakeIo(prResponses())

  await review(io, {
    args: { numbers: [7], reply: '101', notApplicable: 'ADR-0053 keeps it' },
    config: CONFIG,
  })

  assert.equal(posts(io)[0].at(-1), 'body=Not applicable: ADR-0053 keeps it')
  assert.ok(!io.calls.some((call) => call.join(' ').includes('/commits')))
})

test('review: --dry-run prints the reply and posts nothing', async () => {
  const io = fakeIo(prResponses())
  const args = { numbers: [7], reply: '101', commit: 'c0f6638', text: 'done', dryRun: true }

  await review(io, { args, config: CONFIG })

  assert.deepEqual(posts(io), [])
  assert.equal(io.output.join('\n'), 'Would reply in thread 101 of PR #7:\nFixed in c0f6638: done')
})

test('review: argument errors', () => {
  const cases = [
    [['review'], /review takes one PR number/],
    [['review', '7', '--commit', 'abc1234'], /go with --reply/],
    [['review', '7', '--reply', 'abc', '--not-applicable', 'x'], /comment id/],
    [['review', '7', '--reply', '1', '--wait', '--not-applicable', 'x'], /--wait only lists/],
    [['review', '7', '--reply', '1'], /needs --commit/],
    [['review', '7', '--reply', '1', '--commit', 'abc1234'], /needs --commit/],
    [['review', '7', '--reply', '1', '--commit', 'xyz', '--text', 't'], /commit sha/],
    [['review', '7', '--reply', '1', '--not-applicable', 'x', '--text', 't'], /not both/],
    [['status', '--reply', '1'], /status takes no --reply/],
  ]

  for (const [argv, error] of cases) assert.throws(() => parseArgs(argv), error, argv.join(' '))
  assert.equal(parseArgs(['review', '#7', '--wait']).wait, true)
  assert.doesNotThrow(() => checkReviewArgs({ numbers: [7], reply: '1', notApplicable: 'x' }))
})
