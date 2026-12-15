import assert from 'node:assert/strict'
import { test } from 'node:test'
import { carriesPrMore, openPrOf, openPrsArgs, PR_MORE, readOpenPr } from './parts.mjs'

test('the label is pr:more', () => {
  assert.equal(PR_MORE, 'pr:more')
})

test('reads pr:more from label objects and from plain names', () => {
  assert.ok(carriesPrMore([{ name: 'size:L' }, { name: 'pr:more' }]))
  assert.ok(carriesPrMore(['size:L', 'pr:more']))
})

test('no pr:more, no labels or a malformed list is not pr:more', () => {
  assert.ok(!carriesPrMore([{ name: 'size:L' }, 'size:M']))
  assert.ok(!carriesPrMore([]))
  assert.ok(!carriesPrMore(undefined))
  assert.ok(!carriesPrMore(null))
  assert.ok(!carriesPrMore('pr:more'))
  assert.ok(!carriesPrMore([null, {}, { name: 'pr:more-later' }, { name: 'PR:MORE' }]))
})

// The last PR is prepared (pr:more removed) before it merges: while a PR of the ticket's branch is
// open, nothing closes the ticket.
const REPOSITORY = 'worKampo/workampo'
const line = (number, { ref, repo = REPOSITORY }) =>
  JSON.stringify({ number, url: `https://github.com/${REPOSITORY}/pull/${number}`, ref, repo })

test('the open PRs are read from the REST endpoint, every page', () => {
  const args = openPrsArgs(REPOSITORY)
  assert.equal(args[0], 'api')
  assert.equal(args[1], `repos/${REPOSITORY}/pulls?state=open&per_page=100`)
  assert.ok(args.includes('--paginate'))
})

test("an open PR of the ticket's branch is found; another ticket's, a fork's or none is not", () => {
  const output = [line(70, { ref: 'feature/12-x' }), line(71, { ref: 'bugfix/15-y' }), ''].join(
    '\n',
  )
  assert.equal(openPrOf(output, { number: 15, repository: REPOSITORY }).number, 71)
  assert.equal(openPrOf(output, { number: 16, repository: REPOSITORY }), null)
  assert.equal(openPrOf('', { number: 15, repository: REPOSITORY }), null)
  const fork = line(72, { ref: 'feature/15-x', repo: 'someone/workampo' })
  assert.equal(openPrOf(fork, { number: 15, repository: REPOSITORY }), null)
  const cased = line(73, { ref: 'feature/15-x', repo: 'workampo/WORKAMPO' })
  assert.equal(openPrOf(cased, { number: 15, repository: REPOSITORY }).number, 73)
  // A deleted fork has no head repository.
  assert.equal(
    openPrOf(line(74, { ref: 'feature/15-x', repo: null }), { number: 15, repository: REPOSITORY }),
    null,
  )
})

test('readOpenPr reads once and fails when the read fails: not knowing is not "no PR"', () => {
  const calls = []
  const pr = readOpenPr(
    (args) => {
      calls.push(args)
      return line(71, { ref: 'feature/15-y' })
    },
    { number: 15, repository: REPOSITORY },
  )
  assert.equal(pr.number, 71)
  assert.deepEqual(calls, [openPrsArgs(REPOSITORY)])
  const failing = () => {
    throw new Error('HTTP 403')
  }
  assert.throws(() => readOpenPr(failing, { number: 15, repository: REPOSITORY }), /HTTP 403/)
})
