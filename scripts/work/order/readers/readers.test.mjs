// Ticket 392: the reads of the order never lose issues to a silent cut (ADR-0094).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fakeIo } from '../../test-support/fake-io.mjs'
import { CONFIG } from '../../test-support/fixtures.mjs'
import { readOpenPrds } from './readers.mjs'

const R = CONFIG.github.repository
const line = (number, extra = {}) =>
  JSON.stringify({ number, title: `[PRD] ${number}`, milestone: { title: 'MVP', id: 1 }, ...extra })

test('readOpenPrds reads every page of the open type:prd issues and drops pull requests', () => {
  const many = Array.from({ length: 250 }, (_, i) => line(i + 1))
  const text = [...many, line(900, { pull_request: {} }), line(901, { milestone: null })].join('\n')
  const io = fakeIo({ [`gh api --paginate repos/${R}/issues?`]: text })
  const prds = readOpenPrds(io, { config: CONFIG })
  assert.equal(prds.length, 251)
  assert.ok(!prds.some((p) => p.number === 900))
  assert.deepEqual(prds[0], {
    number: 1,
    title: '[PRD] 1',
    milestone: { title: 'MVP' },
    labels: [],
  })
  assert.deepEqual(prds.at(-1), {
    number: 901,
    title: '[PRD] 901',
    milestone: null,
    labels: [],
  })
  const call = io.calls[0].join(' ')
  assert.match(call, /--paginate/)
  assert.match(call, /labels=type:prd/)
  assert.match(call, /state=open/)
  assert.ok(!call.includes('--limit'))
})

test('readOpenPrds returns the label names of each PRD', () => {
  const text = line(5, { labels: [{ name: 'type:prd' }, { name: 'lane:technical' }] })
  const io = fakeIo({ [`gh api --paginate repos/${R}/issues?`]: text })
  assert.deepEqual(readOpenPrds(io, { config: CONFIG })[0].labels, ['type:prd', 'lane:technical'])
})
