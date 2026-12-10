// Ticket 392: `start` refuses a ticket that is out of order (ADR-0091) and --out-of-order starts it on purpose.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { writeCalls } from '../test-support/fake-io.mjs'
import { BRANCH_15, CONFIG, ISSUE_15, PROGRESS } from '../test-support/fixtures.mjs'
import { joined, refusal } from '../work-test-support.mjs'
import { start } from './start.mjs'
import {
  effects,
  orderResponses,
  prd,
  refinementComment,
  said,
  startIo,
  sub,
} from './start.test-support.mjs'

const R = CONFIG.github.repository
const PARENT = `gh api repos/${R}/issues/15/parent`
const under = (number) => ({ [PARENT]: `${number}\n` })
const withBody = (body) => ({ 'gh issue view 15': { ...ISSUE_15, body } })
const createsBranch = (io) => effects(io).some((c) => c.startsWith('git branch --no-track'))
const comments = (io) => joined(io).filter((c) => c.startsWith('gh issue comment'))
const OUT_OF_ORDER = /^## Out of order/
const run = async (overrides = {}, args = {}) => {
  const io = startIo(overrides)
  const error = await refusal(async () =>
    start(io, { args: { numbers: [15], ...args }, config: CONFIG }),
  )
  return { io, error }
}
const refused = ({ io, error }) => {
  assert.ok(error, 'expected a refusal')
  assert.match(error.message, /Refused: #15 is out of order:/)
  assert.match(
    error.message,
    /To start it on purpose: pnpm work start 15 --out-of-order "<reason>"/,
  )
  assert.deepEqual(writeCalls(io), [])
  assert.deepEqual(effects(io), [])
  assert.deepEqual(io.writes, {})
  return error.message
}
const BLOCKED = orderResponses({ blockedBy: { 15: [9] } })

test('start reads the order with the read-only calls of the Notes', async () => {
  // T1 of #392: flips in T3 (replace assert.rejects with its body)
  await assert.rejects(async () => {
    const { io, error } = await run(orderResponses({ subIssues: { 12: [sub(15)] } }))
    assert.equal(error, null)
    const calls = joined(io)
    for (const call of [
      `gh api --paginate repos/${R}/issues/15/dependencies/blocked_by --jq .[] | select(.state == "open") | .number`,
      `gh api --paginate repos/${R}/issues/12/dependencies/blocked_by --jq .[] | select(.state == "open") | .number`,
      `gh api --paginate repos/${R}/issues/12/sub_issues --jq .[] | {number, id, state}`,
      `gh api repos/${R}/issues/12 --jq .milestone.title`,
      `gh issue list --repo ${R} --label type:prd --state open --limit 200 --json number,title,milestone`,
    ])
      assert.ok(calls.includes(call), `${call}\n${calls.join('\n')}`)
    assert.deepEqual(
      writeCalls(io).filter((c) => c.startsWith('gh issue comment')),
      [],
    )
    assert.ok(createsBranch(io))
  })
})

test('start refuses a ticket with an open blocker, before any write', async () => {
  // T1 of #392: flips in T3 (replace assert.rejects with its body)
  await assert.rejects(async () => {
    const message = refused(await run(BLOCKED))
    assert.match(message, /- #15 is blocked by #9 \(open\)/)
  })
})

test('start names one line per open blocker of the ticket', async () => {
  // T1 of #392: flips in T3 (replace assert.rejects with its body)
  await assert.rejects(async () => {
    const message = refused(await run(orderResponses({ blockedBy: { 15: [9, 10] } })))
    assert.match(message, /- #15 is blocked by #9 \(open\)\n- #15 is blocked by #10 \(open\)/)
  })
})

test('start refuses when the PRD has an open blocker', async () => {
  // T1 of #392: flips in T3 (replace assert.rejects with its body)
  await assert.rejects(async () => {
    const message = refused(await run(orderResponses({ blockedBy: { 12: [7] } })))
    assert.match(message, /- PRD #12 is blocked by #7 \(open\)/)
  })
})

test('start refuses when an earlier sub-issue of the PRD is open, naming only the open earlier ones', async () => {
  // T1 of #392: flips in T3 (replace assert.rejects with its body)
  await assert.rejects(async () => {
    const subIssues = { 12: [sub(13), sub(14, 'closed'), sub(15), sub(16)] }
    const message = refused(await run(orderResponses({ subIssues })))
    assert.match(message, /- earlier sub-issues of PRD #12 are open: #13$/m)
    assert.doesNotMatch(message, /#14|#16/)
  })
})

test('start refuses a Post-MVP PRD while MVP PRDs are open, not counting the unordered ones', async () => {
  // T1 of #392: flips in T3 (replace assert.rejects with its body)
  await assert.rejects(async () => {
    const openPrds = [prd(12), prd(384), prd(20, 'Post-MVP')]
    const responses = {
      ...under(20),
      ...orderResponses({ openPrds, subIssues: { 20: [sub(15)] } }),
    }
    const message = refused(await run(responses))
    assert.match(message, /- PRD #20 is Post-MVP while MVP PRDs are open: #12$/m)
    assert.doesNotMatch(message, /#384/)
  })
})

test('start lists every problem together', async () => {
  // T1 of #392: flips in T3 (replace assert.rejects with its body)
  await assert.rejects(async () => {
    const responses = {
      ...under(20),
      ...orderResponses({
        blockedBy: { 15: [9], 20: [7] },
        openPrds: [prd(12), prd(20, 'Post-MVP')],
        subIssues: { 20: [sub(13), sub(15)] },
      }),
    }
    const message = refused(await run(responses))
    for (const line of [
      /^- #15 is blocked by #9 \(open\)$/m,
      /^- PRD #20 is blocked by #7 \(open\)$/m,
      /^- earlier sub-issues of PRD #20 are open: #13$/m,
      /^- PRD #20 is Post-MVP while MVP PRDs are open: #12$/m,
    ])
      assert.match(message, line)
  })
})

test('start checks the order before the refinement', async () => {
  // T1 of #392: flips in T3 (replace assert.rejects with its body)
  await assert.rejects(async () => {
    const stranger = refinementComment('2026-11-10T09:00:00Z')
    const responses = {
      ...BLOCKED,
      'gh api repos/worKampo/workampo/issues/': () =>
        `${JSON.stringify({ ...stranger, user: { login: 'x' } })}\n`,
    }
    refused(await run(responses))
  })
})

test('start: an unordered PRD skips only the sub-issue order (Mantenimiento starts, Diferido tecnico still asks)', async () => {
  // T1 of #392: flips in T3 (replace assert.rejects with its body)
  await assert.rejects(async () => {
    const earlier = { 384: [sub(200), sub(15)], 390: [sub(200), sub(15)] }
    const mantenimiento = await run({
      ...under(384),
      ...orderResponses({ subIssues: earlier }),
    })
    assert.equal(mantenimiento.error, null)
    assert.ok(createsBranch(mantenimiento.io))

    const diferido = await run({ ...under(390), ...orderResponses({ subIssues: earlier }) })
    const message = refused(diferido)
    assert.match(message, /- PRD #390 is Post-MVP while MVP PRDs are open: #12$/m)
    assert.doesNotMatch(message, /earlier sub-issues/)
    assert.doesNotMatch(message, /#384/)
  })
})

test('start: an unordered PRD ignores its own blockers and sub-issues, reading neither', async () => {
  // T1 of #392: flips in T3 (replace assert.rejects with its body)
  await assert.rejects(async () => {
    const responses = {
      ...under(384),
      ...orderResponses({
        blockedBy: { 384: [7] },
        subIssues: { 384: [sub(200), sub(15)] },
      }),
    }
    const { io, error } = await run(responses)
    assert.equal(error, null)
    assert.ok(createsBranch(io))
    const reads = joined(io).filter((c) => /issues\/384\/(dependencies|sub_issues)/.test(c))
    assert.deepEqual(reads, [])
    // The ticket's own blockers still count.
    const own = await run({ ...under(384), ...orderResponses({ blockedBy: { 15: [9] } }) })
    assert.match(refused(own), /- #15 is blocked by #9 \(open\)/)
  })
})

test('start: a Post-MVP PRD starts once only unordered MVP PRDs remain open, keeping its sub-issue order', async () => {
  // T1 of #392: flips in T3 (replace assert.rejects with its body)
  await assert.rejects(async () => {
    const openPrds = [prd(384), prd(20, 'Post-MVP')]
    const ok = await run({
      ...under(20),
      ...orderResponses({ openPrds, subIssues: { 20: [sub(15)] } }),
    })
    assert.equal(ok.error, null)
    assert.ok(createsBranch(ok.io))
    const later = await run({
      ...under(20),
      ...orderResponses({ openPrds, subIssues: { 20: [sub(13), sub(15)] } }),
    })
    assert.match(refused(later), /earlier sub-issues of PRD #20 are open: #13/)
  })
})

test('start with no parent PRD warns, and only the own blockers count', async () => {
  // T1 of #392: flips in T3 (replace assert.rejects with its body)
  await assert.rejects(async () => {
    const orphan = { [PARENT]: new Error('HTTP 404'), ...withBody('Intent') }
    const ok = await run({ ...orphan, ...orderResponses() })
    assert.equal(ok.error, null)
    assert.match(
      ok.io.warnings.join('\n'),
      /#15 has no parent PRD: its order is not checked; place it with pnpm work sub-issue <prd> 15 \(ADR-0091\)/,
    )
    assert.ok(createsBranch(ok.io))
    const blocked = await run({ ...orphan, ...BLOCKED })
    const message = refused(blocked)
    assert.match(message, /- #15 is blocked by #9 \(open\)/)
    assert.doesNotMatch(message, /PRD #/)
  })
})

test('start on an existing branch never checks the order, while a new one with the same blocker is refused', async () => {
  // T1 of #392: flips in T3 (replace assert.rejects with its body)
  await assert.rejects(async () => {
    refused(await run(BLOCKED))
    const local = startIo({
      ...BLOCKED,
      'git for-each-ref': `${BRANCH_15}\n`,
      [`git show ${BRANCH_15}:.work/PROGRESS.md`]: PROGRESS,
      [`git cat-file -e ${BRANCH_15}:.work/PROGRESS.md`]: '',
    })
    start(local, { args: { numbers: [15] }, config: CONFIG })
    const remote = startIo({ ...BLOCKED, 'git ls-remote': `abc\trefs/heads/${BRANCH_15}\n` })
    start(remote, { args: { numbers: [15] }, config: CONFIG })
    for (const io of [local, remote])
      assert.ok(
        !joined(io).some((c) => c.includes('/dependencies/blocked_by')),
        joined(io).join('\n'),
      )
  })
})

test('start refuses when the order cannot be read', async () => {
  // T1 of #392: flips in T3 (replace assert.rejects with its body)
  await assert.rejects(async () => {
    const broken = orderResponses({ blockedBy: { 15: new Error('HTTP 502') } })
    const { io, error } = await run(broken)
    assert.ok(error, 'expected a refusal')
    assert.deepEqual(writeCalls(io), [])
    assert.deepEqual(effects(io), [])
  })
})

test('start --out-of-order goes on and comments the reason and what it skipped, as the App', async () => {
  // T1 of #392: flips in T3 (replace assert.rejects with its body)
  await assert.rejects(async () => {
    const { io, error } = await run(
      { ...orderResponses({ blockedBy: { 15: [9], 12: [7] } }) },
      { outOfOrder: 'the demo needs it' },
    )
    assert.equal(error, null)
    assert.ok(createsBranch(io))
    assert.deepEqual(comments(io), [`gh issue comment 15 --repo ${R} --body-file -`])
    const body = io.inputs.find((text) => OUT_OF_ORDER.test(text))
    assert.equal(
      body.trimEnd(),
      [
        '## Out of order (2026-11-18)',
        '',
        'Started out of order: the demo needs it',
        '',
        'Skipped:',
        '- #15 is blocked by #9 (open)',
        '- PRD #12 is blocked by #7 (open)',
      ].join('\n'),
    )
  })
})

test('start --out-of-order checks the reason with the write rules and writes nothing on a hit', async () => {
  // T1 of #392: flips in T3 (replace assert.rejects with its body)
  await assert.rejects(async () => {
    const { io, error } = await run(BLOCKED, { outOfOrder: 'it closes #5 for now' })
    assert.ok(error, 'expected a refusal')
    assert.match(error.message, /closes #5 with a closing keyword/)
    assert.deepEqual(writeCalls(io), [])
    assert.deepEqual(effects(io), [])
  })
})

test('start --out-of-order --dry-run prints the comment as "Would run" and writes nothing', async () => {
  // T1 of #392: flips in T3 (replace assert.rejects with its body)
  await assert.rejects(async () => {
    const { io, error } = await run(BLOCKED, { outOfOrder: 'the demo needs it', dryRun: true })
    assert.equal(error, null)
    assert.deepEqual(writeCalls(io), [])
    const text = io.output.join('\n')
    assert.match(text, new RegExp(`Would run: gh issue comment 15 --repo ${R} --body-file -`))
    assert.match(text, /## Out of order \(2026-11-18\)/)
    assert.match(text, /Started out of order: the demo needs it/)
  })
})

test('start --out-of-order with nothing out of order posts no comment and says it is not needed', async () => {
  // T1 of #392: flips in T3 (replace assert.rejects with its body)
  await assert.rejects(async () => {
    const { io, error } = await run({}, { outOfOrder: 'just in case' })
    assert.equal(error, null)
    assert.ok(createsBranch(io))
    assert.deepEqual(comments(io), [])
    assert.deepEqual(
      io.inputs.filter((text) => OUT_OF_ORDER.test(text)),
      [],
    )
    assert.match(said(io), /#15 is in order: --out-of-order is not needed/)
  })
})
