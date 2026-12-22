// Ticket 299: a PRD with a hypothesis closes with its last ticket only once its "Outcome review"
// comment exists (ADR-0034, ADR-0094); without a hypothesis it closes as before.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { workspaceGit } from '../../_shared/work-test-support.mjs'
import { close } from '../../close/close.mjs'
import { fakeIo, IDENTITY } from '../../test-support/fake-io.mjs'
import { CONFIG } from '../../test-support/fixtures.mjs'
import { BOARD_COLUMNS } from '../_shared/board-test-support.mjs'
import { hasHypothesis } from './prd-card.mjs'

const REPO = CONFIG.github.repository
const url = (number) => `https://github.com/${REPO}/issues/${number}`
const TEMPLATE =
  '## Problem\nx\n\n## Hypothesis\n<!-- Optional: "Creemos que..." -->\n\n## Goals\ny\n'
const WITH =
  '## Problem\nx\n\n## Hypothesis\nCreemos que A hará que B; lo sabremos cuando C.\n\n## Goals\ny\n'
const person = { login: 'workampo-dev', type: 'User' }
const review = { user: person, body: '## Outcome review\nResult and decision: continue.' }

const closeIo = (prdBody, { comments = [], extra = {} } = {}) =>
  fakeIo(
    {
      ...IDENTITY,
      ...BOARD_COLUMNS,
      ...workspaceGit(),
      [`gh api repos/${REPO}/issues/15/parent`]: new Error('HTTP 404'),
      'git fetch': '',
      'gh pr list': [],
      'gh issue close': '',
      'gh issue view 15': { number: 15, url: url(15), state: 'OPEN', body: 'PRD #12\n' },
      'gh issue view 12': { number: 12, url: url(12), state: 'OPEN', body: prdBody },
      'gh api --paginate': JSON.stringify({ number: 15, id: 2, state: 'open' }),
      [`gh api repos/${REPO}/issues/12/comments`]: comments
        .map((c) => JSON.stringify(c))
        .join('\n'),
      ...extra,
    },
    { env: { GH_TOKEN: 'x' } },
  )
const closedPrds = (io) =>
  io.calls.map((c) => c.join(' ')).filter((c) => c.startsWith('gh issue close 12 '))

test('hasHypothesis: only a filled "Hypothesis" section counts, not the template comment', () => {
  assert.equal(hasHypothesis(WITH), true)
  assert.equal(hasHypothesis(TEMPLATE), false)
  assert.equal(hasHypothesis('## Hypothesis\nSe cree que X.'), true, 'the last section')
  assert.equal(hasHypothesis('## Hipótesis\r\nSe cree que X.\r\n'), true)
  assert.equal(hasHypothesis('## Problem\nHypothesis: none'), false)
  assert.equal(hasHypothesis(undefined), false)
  assert.equal(
    hasHypothesis('## Hypothesis ##\nSe cree que X.\n\n## Goals\n'),
    true,
    'closing hashes',
  )
  assert.equal(hasHypothesis('## Hypothesis ##\n<!-- Optional -->\n\n## Goals\n'), false)
  // The text around a comment never joins into another comment: "<!" and "-- hidden -->" stay text.
  assert.equal(hasHypothesis('## Hypothesis\n<!<!---->-- hidden -->\n'), true)
  assert.equal(hasHypothesis('## Hypothesis\n<!-- a --> <!-- b -->\n'), false)
  assert.equal(hasHypothesis('## Hypothesis\n<!-- a -->Se cree que X.\n'), true)
  assert.equal(hasHypothesis('## Hypothesis\n<!-- never closed\nSe cree que X.'), false)
})

test('close: a PRD without hypothesis closes with its last ticket, whatever its comments', () => {
  const io = closeIo(TEMPLATE)
  close(io, { args: { numbers: [15] }, config: CONFIG })
  assert.equal(closedPrds(io).length, 1)
  assert.match(closedPrds(io)[0], /by `pnpm work close`/)
})

test('close: a PRD with a hypothesis and no "Outcome review" is not closed and warns', () => {
  const none = closeIo(WITH)
  close(none, { args: { numbers: [15] }, config: CONFIG })
  assert.equal(closedPrds(none).length, 0)
  assert.ok(
    none.warnings.some(
      (w) =>
        /PRD #12 has a hypothesis and no "Outcome review"/.test(w) &&
        w.includes('`pnpm work close 15`'),
    ),
    none.warnings.join('\n'),
  )

  // A stranger's comment, or a comment that only mentions the review, is not the review.
  const stranger = closeIo(WITH, {
    comments: [
      { user: { login: 'someone', type: 'User' }, body: '## Outcome review\nx' },
      { user: person, body: 'We will do the outcome review later.' },
      { user: person, body: '## Outcome review\n  \n' },
      { user: person, body: 'Outcome review' },
    ],
  })
  close(stranger, { args: { numbers: [15] }, config: CONFIG })
  assert.equal(closedPrds(stranger).length, 0)
})

test('close: a PRD with "## Hypothesis ##" and no review stays open', () => {
  const io = closeIo('## Hypothesis ##\nCreemos que A hará que B.\n\n## Goals\ny\n')
  close(io, { args: { numbers: [15] }, config: CONFIG })
  assert.equal(closedPrds(io).length, 0)
})

test('close: a PRD with a hypothesis and its "Outcome review" closes', () => {
  const io = closeIo(WITH, { comments: [review] })
  close(io, { args: { numbers: [15] }, config: CONFIG })
  assert.equal(closedPrds(io).length, 1)
  assert.deepEqual(io.warnings, [])
})

test('close: a failed read of the PRD comments warns and leaves the PRD open', () => {
  const io = closeIo(WITH, {
    extra: { [`gh api repos/${REPO}/issues/12/comments`]: new Error('HTTP 502') },
  })
  close(io, { args: { numbers: [15] }, config: CONFIG })
  assert.equal(closedPrds(io).length, 0)
  assert.ok(
    io.warnings.some((w) => /the PRD of #15 is not closed/.test(w)),
    io.warnings.join('\n'),
  )
})
