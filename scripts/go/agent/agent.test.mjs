import assert from 'node:assert/strict'
import { test } from 'node:test'
import { claudeReader } from './agent.claude.mjs'
import { cleanEnv, runAgent } from './agent.mjs'

test('any program that reads its orders is an agent, and it gets no credential', async () => {
  process.env.SOME_TOKEN = 'secret'
  const result = await runAgent({
    line: `node -p require('fs').readFileSync(0,'utf8')+process.env.SOME_TOKEN`,
    ...{ prompt: 'do it, token: ', cwd: process.cwd() },
  })
  delete process.env.SOME_TOKEN
  assert.equal(result.isOk, true)
  assert.equal(result.text, 'do it, token: undefined')
})

test('the subscription is used: a key that would be charged does not reach the agent', () => {
  const env = { ANTHROPIC_API_KEY: 'x', GH_TOKEN: 'x', CLAUDE_CONFIG_DIR: 'dir', Path: 'p' }
  assert.deepEqual(cleanEnv(env), { CLAUDE_CONFIG_DIR: 'dir', Path: 'p' })
})

const read = (...events) => {
  const reader = claudeReader()
  for (const event of events) reader.line(JSON.stringify(event))
  return reader.result()
}
const limit = (info) => ({ type: 'rate_limit_event', rate_limit_info: info })

test('an agent that starts to use paid usage is cut at once, still at work', async () => {
  const event = `{type:'rate_limit_event',rate_limit_info:{isUsingOverage:true}}`
  const result = await runAgent({
    // Without the cut it would never end.
    line: `node -e console.log(JSON.stringify(${event}));setInterval(String,1000)`,
    ...{ prompt: 'x', cwd: process.cwd(), reader: claudeReader() },
  })
  assert.match(result.fatal, /cobrar/)
  assert.equal(result.isOk, false)
})

test('Claude at its limit waits until it opens again, and never pays for more', () => {
  const failed = { type: 'result', is_error: true, result: 'limit' }
  const waiting = read(limit({ status: 'rejected', resetsAt: 1000 }), failed)
  assert.deepEqual([waiting.limitUntil, waiting.fatal], [new Date(1_000_000), null])
  assert.match(read(limit({ isUsingOverage: true }), failed).fatal, /cobrar/)
  assert.match(read({ ...failed, result: 'Please run /login' }).fatal, /auth login/)
})
