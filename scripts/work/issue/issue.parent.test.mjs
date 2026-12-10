// Ticket 392: `issue create --parent <prd> [--after <m> | --first]` places the new issue (ADR-0091).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fakeIo, writeCalls } from '../test-support/fake-io.mjs'
import { CONFIG } from '../test-support/fixtures.mjs'
import { refusal } from '../work-test-support.mjs'
import { issueCreate } from './issue.mjs'

const R = CONFIG.github.repository
const API = `gh api repos/${R}`
const URL = `https://github.com/${R}/issues/77`
const FILES = { 'body.md': 'Intent\n', 'refine.md': 'Refinement\n' }
const CREATE = {
  title: 'feat: invite',
  bodyFile: 'body.md',
  milestone: 'MVP',
  labels: ['size:M', 'type:chore'],
}
const CREATE_CALL = `gh issue create --repo ${R} --title feat: invite --body-file body.md --milestone MVP --label size:M --label type:chore`
const POST = `gh api -X POST repos/${R}/issues/4/sub_issues -F sub_issue_id=577`
const PATCH = `gh api -X PATCH repos/${R}/issues/4/sub_issues/priority -F sub_issue_id=577`
const noParent = Object.assign(new Error('HTTP 404'), { stderr: 'HTTP 404' })
const siblings = '{"number":7,"id":107,"state":"open"}\n{"number":9,"id":109,"state":"open"}\n'

const create = async (args, extra = {}) => {
  const io = fakeIo(
    {
      'gh issue create': `${URL}\n`,
      'gh issue comment': `${URL}#issuecomment-9\n`,
      [`${API}/issues/77/parent --jq .number`]: noParent,
      'gh api --paginate': siblings,
      [`${API}/issues/77 --jq .id`]: '577\n',
      'gh api -X': '{}',
      ...extra,
    },
    { files: FILES },
  )
  const full = { numbers: [], json: false, dryRun: false, ...CREATE, ...args }
  const error = await refusal(() => issueCreate(io, { args: full, config: CONFIG }))
  return { io, error }
}

test('issue create --parent: creates, then places the issue under the PRD', async () => {
  // T1 of #392: flips in T5 (replace assert.rejects with its body)
  await assert.rejects(async () => {
    const { io, error } = await create({ parent: 4, json: true })
    assert.equal(error, null)
    assert.deepEqual(writeCalls(io), [CREATE_CALL, POST])
    assert.deepEqual(io.output, [JSON.stringify({ number: 77, url: URL, parent: 4 })])
  })
})

test('issue create --parent --after: places the issue after m, after the refinement comment', async () => {
  // T1 of #392: flips in T5 (replace assert.rejects with its body)
  await assert.rejects(async () => {
    const { io, error } = await create({
      parent: 4,
      after: 7,
      refinementFile: 'refine.md',
      json: true,
    })
    assert.equal(error, null)
    assert.deepEqual(writeCalls(io), [
      CREATE_CALL,
      `gh issue comment 77 --repo ${R} --body-file refine.md`,
      POST,
      `${PATCH} -F after_id=107`,
    ])
    assert.deepEqual(io.output, [JSON.stringify({ number: 77, url: URL, parent: 4, after: 7 })])
  })
})

test('issue create --parent --first: places the issue before the first sub-issue', async () => {
  // T1 of #392: flips in T5 (replace assert.rejects with its body)
  await assert.rejects(async () => {
    const { io, error } = await create({ parent: 4, first: true, json: true })
    assert.equal(error, null)
    assert.deepEqual(writeCalls(io), [CREATE_CALL, POST, `${PATCH} -F before_id=107`])
    assert.deepEqual(io.output, [JSON.stringify({ number: 77, url: URL, parent: 4, first: true })])
  })
})

test('issue create --parent --after: a refused position creates nothing', async () => {
  // T1 of #392: flips in T5 (replace assert.rejects with its body)
  await assert.rejects(async () => {
    const { io, error } = await create({ parent: 4, after: 99 })
    assert.ok(error, 'expected a refusal')
    assert.match(error.message, /#99 is not a sub-issue of #4/)
    assert.deepEqual(writeCalls(io), [])
  })
})

test('issue create: a PRD has no parent PRD', async () => {
  // T1 of #392: flips in T5 (replace assert.rejects with its body)
  await assert.rejects(async () => {
    const { io, error } = await create({ title: '[PRD] Team', labels: ['type:prd'], parent: 4 })
    assert.ok(error, 'expected a refusal')
    assert.match(error.message, /a PRD has no parent PRD \(ADR-0091\)/)
    assert.deepEqual(writeCalls(io), [])
  })
})

test('issue create --parent: a failed placing says what was created', async () => {
  // T1 of #392: flips in T5 (replace assert.rejects with its body)
  await assert.rejects(async () => {
    const { io, error } = await create({ parent: 4 }, { 'gh api -X': new Error('HTTP 422') })
    assert.ok(error, 'expected an error')
    assert.match(error.message, /Created #77 \(.*\) but placing it under #4 failed: .*HTTP 422/)
    assert.equal(writeCalls(io)[0], CREATE_CALL)
  })
})

test('issue create without --parent warns, but not for a PRD nor with a parent, and still creates', async () => {
  // T1 of #392: flips in T5 (replace assert.rejects with its body)
  await assert.rejects(async () => {
    const plain = await create({})
    assert.equal(plain.error, null)
    assert.deepEqual(writeCalls(plain.io), [CREATE_CALL])
    assert.match(
      plain.io.warnings.join('\n'),
      /#77 has no parent PRD: place it with pnpm work sub-issue <prd> 77 --after <m> \(ADR-0091\)/,
    )
    const prd = await create({ title: '[PRD] Team', labels: ['type:prd'] })
    assert.equal(prd.error, null)
    assert.deepEqual(prd.io.warnings, [])
    const parented = await create({ parent: 4 })
    assert.equal(parented.error, null)
    assert.deepEqual(parented.io.warnings, [])
  })
})

test('issue create --parent --dry-run reads the siblings, prints the create and the placing, writes nothing', async () => {
  // T1 of #392: flips in T5 (replace assert.rejects with its body)
  await assert.rejects(async () => {
    const { io, error } = await create({ parent: 4, after: 7, dryRun: true })
    assert.equal(error, null)
    assert.deepEqual(writeCalls(io), [])
    const calls = io.calls.map((call) => call.join(' '))
    assert.ok(calls.some((c) => c.startsWith(`gh api --paginate repos/${R}/issues/4/sub_issues`)))
    assert.ok(!calls.some((c) => c.includes('issues/77')), 'nothing reads the new issue')
    const text = io.output.join('\n')
    assert.match(text, /Would run: gh issue create/)
    assert.match(
      text,
      new RegExp(`Would run: gh api -X POST repos/${R}/issues/4/sub_issues .*<new>`),
    )
    assert.match(
      text,
      new RegExp(`Would run: gh api -X PATCH repos/${R}/issues/4/sub_issues/priority .*<new>`),
    )
  })
})
