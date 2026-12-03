import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BOARD_API, CONFIG, fakeIo, IDENTITY, ISSUE_15, writeCalls } from '../work-test-support.mjs'
import { close } from './close.mjs'

test('close: completed with the learning, idempotent, and --dry-run writes nothing', () => {
  const responses = {
    ...IDENTITY,
    ...BOARD_API,
    'gh issue view 15': { number: 15, url: ISSUE_15.url, state: 'OPEN' },
    'gh issue close': '',
  }
  const io = fakeIo(responses)
  close(io, { args: { numbers: [15], learning: 'Check X first' }, config: CONFIG })
  const [closing] = io.calls.filter((c) => c[1] === 'issue' && c[2] === 'close')
  assert.deepEqual(closing.slice(0, 7), [
    'gh',
    'issue',
    'close',
    '15',
    '--repo',
    'worKampo/workampo',
    '--reason',
  ])
  assert.equal(closing[7], 'completed')
  assert.match(closing[9], /Proposed learning: Check X first/)
  assert.ok(writeCalls(io).at(-1).endsWith('O-Done'))

  const again = fakeIo({
    ...responses,
    'gh issue view 15': { number: 15, url: ISSUE_15.url, state: 'CLOSED' },
  })
  close(again, { args: { numbers: [15] }, config: CONFIG })
  assert.ok(!writeCalls(again).some((c) => c.startsWith('gh issue close')))

  const dry = fakeIo(responses)
  close(dry, { args: { numbers: [15], dryRun: true }, config: CONFIG })
  assert.deepEqual(writeCalls(dry), [])
  assert.match(
    dry.output.join('\n'),
    /Would run: gh issue close 15 [\s\S]*Would move the board card to Done/,
  )
})
