import assert from 'node:assert/strict'
import { test } from 'node:test'
import { IDENTITY } from '../../test-support/fake-io.mjs'
import { CONFIG as WORK } from '../../test-support/fixtures.mjs'
import { review } from '../review.mjs'
import { CONFIG, fakeIo, HEAD, prResponses, REPO } from '../review.test-support.mjs'
import { reviewerClean } from './clean.mjs'

// The App's identity is checked before the post, as for a thread's answer.
const WITH_EMAIL = { github: { ...CONFIG.github, commitEmail: WORK.github.commitEmail } }

// `--reviewer-clean`: the App records the subagent reviewer's clean pass on the PR's head.
const APP = { login: 'workampo-agents[bot]', type: 'Bot' }
const PASS = `Reviewer pass: clean at ${HEAD}`
const POST = `gh api --method POST ${REPO}/issues/7/comments`

function ioWith(issueComments, { head = HEAD, overrides = {} } = {}) {
  const responses = { ...prResponses({ issueComments }), ...IDENTITY, ...overrides }
  responses[`gh api ${REPO}/pulls/7 --jq .head.sha`] = `${head}\n`
  responses[POST] = '{}'
  return fakeIo(responses)
}
const posts = (io) => io.calls.filter((c) => c.join(' ').startsWith(POST))
// `seen`: the head the reviewer saw, the PR's head unless a test moves it.
const run = (io, { kind = true, seen = HEAD } = {}) =>
  review(io, { args: { numbers: [7], reviewerClean: kind, reviewedSha: seen }, config: WITH_EMAIL })

test('--reviewer-clean posts exactly "Reviewer pass: clean at <head sha>" as the App', async () => {
  const io = ioWith([])
  await run(io)
  assert.equal(posts(io).length, 1)
  assert.ok(posts(io)[0].includes(`body=${PASS}`))
})

test('--reviewer-clean does not post a duplicate at the same head by the App', async () => {
  const io = ioWith([{ id: 1, user: APP, body: PASS }])
  await run(io)
  assert.equal(posts(io).length, 0)
  assert.match(io.output.join('\n'), /already/i)
})

test('--reviewer-clean ignores a pass by someone else and posts again after a new head', async () => {
  const other = { id: 2, user: { login: 'someone', type: 'User' }, body: PASS }
  const io = ioWith([other])
  await run(io)
  assert.equal(posts(io).length, 1)

  const newHead = 'a'.repeat(40)
  const again = ioWith([{ id: 1, user: APP, body: PASS }], { head: newHead })
  await run(again, { seen: newHead })
  assert.ok(posts(again)[0].includes(`body=Reviewer pass: clean at ${newHead}`))
})

test('--reviewer-clean needs the App token', async () => {
  const io = ioWith([])
  io.env = {}
  await assert.rejects(run(io), /GH_TOKEN/)
  assert.equal(posts(io).length, 0)
})

test('--reviewer-clean security posts "Reviewer pass (security): clean at <head sha>"', async () => {
  const io = ioWith([{ id: 1, user: APP, body: PASS }])
  await run(io, { kind: 'security' })
  assert.equal(posts(io).length, 1)
  assert.ok(posts(io)[0].includes(`body=Reviewer pass (security): clean at ${HEAD}`))

  const again = ioWith([{ id: 2, user: APP, body: `Reviewer pass (security): clean at ${HEAD}` }])
  await run(again, { kind: 'security' })
  assert.equal(posts(again).length, 0)
})

test('--reviewer-clean checks the App identity like --reply: another account posts nothing', async () => {
  const io = ioWith([], {
    overrides: {
      'gh api /installation/repositories': () => {
        throw new Error('gh api failed: HTTP 403')
      },
    },
  })
  await assert.rejects(run(io), /not a token of the agents' App/)
  assert.equal(posts(io).length, 0)
})

test('--reviewer-clean posts only when the SHA the reviewer saw is the PR head', async () => {
  const io = ioWith([])
  await run(io, { kind: 'security', seen: HEAD })
  assert.equal(posts(io).length, 1)
  assert.ok(posts(io)[0].includes(`body=Reviewer pass (security): clean at ${HEAD}`))
})

test('--reviewer-clean with an older SHA is refused and posts nothing: review it again', async () => {
  const older = 'e'.repeat(40)
  for (const kind of [true, 'security']) {
    const io = ioWith([])
    await assert.rejects(run(io, { kind, seen: older }), /head moved: review it again/)
    assert.equal(posts(io).length, 0)
  }
})

test('--reviewer-clean without the SHA the reviewer saw posts nothing', async () => {
  const io = ioWith([])
  await assert.rejects(run(io, { seen: null }), /--reviewer-clean \[security\] <sha>/)
  assert.equal(posts(io).length, 0)
})

test('--reviewer-clean --dry-run posts nothing and says what it would post', () => {
  for (const kind of [true, 'security']) {
    const io = ioWith([])
    reviewerClean({
      io,
      repository: REPO.replace(/^repos\//, ''),
      number: 7,
      config: WITH_EMAIL,
      kind,
      seen: HEAD,
      dryRun: true,
    })
    assert.equal(posts(io).length, 0)
    const text = kind === true ? PASS : `Reviewer pass (security): clean at ${HEAD}`
    assert.ok(io.output.join('\n').includes(`Would post on PR #7: ${text}`), io.output.join('\n'))
  }
  // Still refused when the head moved.
  const io = ioWith([])
  const moved = {
    io,
    repository: REPO.replace(/^repos\//, ''),
    number: 7,
    config: WITH_EMAIL,
    kind: true,
  }
  assert.throws(() => reviewerClean({ ...moved, seen: 'e'.repeat(40), dryRun: true }), /head moved/)
})

test('review --reviewer-clean --dry-run posts nothing and says what it would post', async () => {
  const io = ioWith([])
  const args = { numbers: [7], reviewerClean: 'security', reviewedSha: HEAD, dryRun: true }
  await review(io, { args, config: WITH_EMAIL })
  assert.equal(posts(io).length, 0)
  assert.match(io.output.join('\n'), /Would post on PR #7: Reviewer pass \(security\)/)
})

test('--reviewer-clean security warns when the plain pass of that head is missing (note 618)', async () => {
  const io = ioWith([{ id: 1, user: APP, body: `Reviewer pass: clean at ${'a'.repeat(40)}` }])
  await run(io, { kind: 'security' })
  assert.equal(posts(io).length, 1)
  assert.match(io.warnings.join('\n'), /no plain reviewer pass at c0f6638/)
})

// CodeRabbit on PR #622: a rerun with the security pass already posted still warns of the plain one.
test('a security pass already posted still warns when the plain pass at the head is missing', async () => {
  const io = ioWith([{ id: 1, user: APP, body: `Reviewer pass (security): clean at ${HEAD}` }])
  await run(io, { kind: 'security' })
  assert.equal(posts(io).length, 0)
  assert.match(io.warnings.join('\n'), /no plain reviewer pass at c0f6638/)
})
