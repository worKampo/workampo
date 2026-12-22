import assert from 'node:assert/strict'
import { test } from 'node:test'
import { IDENTITY } from '../../test-support/fake-io.mjs'
import { CONFIG as WORK } from '../../test-support/fixtures.mjs'
import { review } from '../review.mjs'
import { CODERABBIT, CONFIG, fakeIo, HEAD, prResponses, REPO } from '../review.test-support.mjs'

// Ticket 496, E1: when the App opened the PR and CodeRabbit skipped it (a bot), `pnpm work review`
// says so and proposes going back to the person opening the PR (`pnpm work pr --by-person`).
// `--reviewer-clean` records the subagent reviewer's clean pass as a comment of the App with the
// PR's head SHA; `pnpm work merge` reads it back.

// With the commit email the App's identity check reads (`--reviewer-clean`).
const NO_CUSTOMERS = {
  github: { ...CONFIG.github, commitEmail: WORK.github.commitEmail },
  work: { noCustomers: true },
}
const BOT = '<!-- x -->\n> [!IMPORTANT]\n> ## Review skipped\n>\n> Bot user detected.'
const REQUEST = {
  id: 8,
  user: { login: 'workampo-agents[bot]', type: 'Bot' },
  created_at: '2026-12-08T22:00:00Z',
  body: '@coderabbitai review',
}
const SKIPPED = {
  id: 5,
  user: CODERABBIT,
  updated_at: '2026-12-08T22:30:00Z',
  body: BOT,
}

function reviewIo(extra = {}) {
  const responses = { ...prResponses({ issueComments: [REQUEST, SKIPPED], ...extra }), ...IDENTITY }
  responses[`gh api ${REPO}/pulls/7/reviews`] = ''
  // The ways the App may post the pass.
  responses['gh pr comment'] = ''
  responses['gh issue comment'] = ''
  responses[`gh api --method POST ${REPO}/issues/7/comments`] = '{}'
  responses[`gh api -X POST ${REPO}/issues/7/comments`] = '{}'
  const io = fakeIo(responses)
  io.inputs = []
  const run = io.run
  // biome-ignore lint/complexity/useMaxParams: io.run keeps execFileSync's (file, args, options).
  io.run = (command, args, options) => {
    if (options?.input) io.inputs.push(options.input)
    return run(command, args, options)
  }
  return io
}

test('E1: a bot skip of a PR the App opened proposes going back to the person opening it', async () => {
  const io = reviewIo()
  await review(io, { args: { numbers: [7] }, config: NO_CUSTOMERS })
  const report = io.output.join('\n')
  assert.match(report, /CodeRabbit skipped this PR: it was opened by a bot/)
  assert.match(report, /pnpm work pr --by-person --title "<type>: <subject>"/)
  assert.match(report, /person/i)
})

test('E1: --reviewer-clean posts, as the App, a comment with the PR head SHA', async () => {
  const io = reviewIo()
  await review(io, {
    args: { numbers: [7], reviewerClean: true, reviewedSha: HEAD },
    config: NO_CUSTOMERS,
  })
  const posted = [
    ...io.inputs,
    ...io.calls.filter((c) => /comment|comments/.test(c.join(' '))).map((c) => c.join(' ')),
  ]
  assert.ok(
    posted.some((text) => text.includes(`Reviewer pass: clean at ${HEAD}`)),
    io.calls.map((c) => c.join(' ')).join('\n'),
  )
  assert.ok(io.calls.some((c) => c[0] === 'gh' && /POST|comment/.test(c.join(' '))))
})
