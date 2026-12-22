import assert from 'node:assert/strict'
import { test } from 'node:test'
import { refusal } from '../_shared/work-test-support.mjs'
import { fakeIo, writeCalls } from '../test-support/fake-io.mjs'
import { COMMENTS, CONFIG, commentsOf, PROGRESS } from '../test-support/fixtures.mjs'
import { progress } from './progress.mjs'

const R = CONFIG.github.repository
const URL = `https://github.com/${R}/pull/20#issuecomment-`
const bot = { login: 'workampo-agents[bot]', type: 'Bot' }
const comment = (id, { user = bot, body = PROGRESS } = {}) => ({
  id,
  html_url: `${URL}${id}`,
  user,
  body,
})
const FILES = { 'p.md': `${PROGRESS}\n`, 'log.md': '## Work log\nx\n' }
const exec = async (args, list = []) => {
  const isPr = args.isPr ?? true
  const io = fakeIo(
    {
      [`gh api repos/${R}/pulls/20`]: isPr ? '20\n' : new Error('HTTP 404'),
      [COMMENTS]: commentsOf([{ number: 20, comments: list }]),
      'gh api -X PATCH': '{}',
      'gh pr comment': `${URL}90\n`,
      'git diff': Array.from({ length: args.reviewable ?? 0 }, (_, i) => `src/f${i}.ts`).join('\0'),
    },
    { files: FILES },
  )
  const full = { numbers: [20], bodyFile: 'p.md', json: true, dryRun: false, ...args }
  const error = await refusal(() => progress(io, { args: full, config: CONFIG }))
  return { io, error }
}

test('progress: edits the App bot newest Progress comment, not a stranger or another heading', async () => {
  const list = [
    comment(1),
    comment(2),
    comment(3, { body: '## Work log\nx' }),
    comment(4, { user: { login: 'workampo-agents', type: 'User' } }),
  ]
  const { io, error } = await exec({}, list)
  assert.equal(error, null)
  assert.deepEqual(writeCalls(io), [`gh api -X PATCH repos/${R}/issues/comments/2 -F body=@p.md`])
  assert.deepEqual(io.output, [JSON.stringify({ number: 20, url: `${URL}2`, replaced: true })])
})

test('progress: posts the first Progress comment on the PR', async () => {
  const { io, error } = await exec({}, [comment(5, { user: { login: 'x', type: 'User' } })])
  assert.equal(error, null)
  assert.deepEqual(writeCalls(io), [`gh pr comment 20 --repo ${R} --body-file p.md`])
  assert.equal(JSON.parse(io.output[0]).replaced, false)
})

test('progress: refuses a body that is not a Progress text, and --dry-run writes nothing', async () => {
  const wrong = await exec({ bodyFile: 'log.md' }, [comment(1)])
  assert.match(wrong.error.message, /Progress/)
  assert.deepEqual(writeCalls(wrong.io), [])
  const dry = await exec({ dryRun: true }, [comment(1)])
  assert.equal(dry.error, null)
  assert.deepEqual(writeCalls(dry.io), [])
})

test('progress: refuses an issue number, before reading or writing any comment', async () => {
  const { io, error } = await exec({ isPr: false }, [comment(1)])
  assert.match(error.message, /#20 is not a pull request/)
  assert.ok(!io.calls.some((call) => call.join(' ').includes('/comments')))
})

test('progress: shows the PR size after the update, with the warning from 80 files', async () => {
  const { io, error } = await exec({ json: false, reviewable: 85 }, [comment(1)])
  assert.equal(error, null)
  assert.match(io.output.at(-1), /^PR size: 85 reviewable files of 100\. From 80 on, cut/)
})
