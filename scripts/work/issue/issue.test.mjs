import assert from 'node:assert/strict'
import { test } from 'node:test'
import { refusal, WIN_PATH } from '../_shared/work-test-support.mjs'
import { fakeIo, writeCalls } from '../test-support/fake-io.mjs'
import { COMMENTS, CONFIG, commentsOf } from '../test-support/fixtures.mjs'
import { issueComment, issueCreate, issueEdit } from './issue.mjs'

const R = CONFIG.github.repository
const URL = `https://github.com/${R}/issues/77`
const COMMENT_URL = `https://github.com/${R}/issues/15#issuecomment-`
const FILES = {
  'body.md': 'Intent\n',
  'refine.md': 'Refinement\n',
  'note.md': 'Pendiente de refinar\nan idea\n',
  'closing.md': 'After this it closes #5\n',
  'path.md': `see ${WIN_PATH}\n`,
  'log.md': '## Work log\nstep 2\n',
}
const gh = (io) => io.calls.map((call) => call.join(' '))
const exec = async (name, { args, responses = {} }) => {
  const io = fakeIo(responses, { files: FILES })
  const full = { numbers: [], json: false, dryRun: false, ...args }
  const run = { issueCreate, issueComment, issueEdit }[name]
  const error = await refusal(() => run(io, { args: full, config: CONFIG }))
  return { io, error }
}
const refuses = (result, pattern) => {
  assert.ok(result.error, 'expected a refusal')
  assert.match(result.error.message, pattern)
  assert.deepEqual(writeCalls(result.io), [])
}

// issue create
const CREATE = {
  title: 'feat: invite',
  bodyFile: 'body.md',
  milestone: 'MVP',
  labels: ['size:M', 'type:chore'],
}
const CREATE_GH = {
  'gh issue create': `${URL}\n`,
  'gh issue comment': `${URL}#issuecomment-9\n`,
}
const create = (args) => exec('issueCreate', { args: { ...CREATE, ...args }, responses: CREATE_GH })
const CLOSES_5 = /closes #5 with a closing keyword/

test('issue create: one gh call, then the refinement comment', async () => {
  const { io, error } = await create({ refinementFile: 'refine.md', json: true })
  assert.equal(error, null)
  assert.deepEqual(gh(io), [
    `gh issue create --repo ${R} --title feat: invite --body-file body.md --milestone MVP --label size:M --label type:chore`,
    `gh issue comment 77 --repo ${R} --body-file refine.md`,
  ])
  assert.deepEqual(io.output, [JSON.stringify({ number: 77, url: URL })])
})

test('issue create: without a refinement it makes one call and prints a short line', async () => {
  const { io, error } = await create({})
  assert.equal(error, null)
  assert.equal(gh(io).length, 1)
  assert.equal(io.output.length, 1)
  assert.match(io.output[0], /77/)
})

test('issue create: refuses a missing or wrong milestone', async () => {
  refuses(await create({ milestone: undefined }), /milestone/)
  refuses(await create({ milestone: 'Later' }), /milestone/)
})

test('issue create: refuses no size label and two size labels', async () => {
  refuses(await create({ labels: ['type:chore'] }), /size:/)
  refuses(await create({ labels: ['size:S', 'size:M'] }), /size:/)
})

test('issue create: a firm ticket with its refinement waits for the size, never two', async () => {
  const firm = await create({ labels: ['type:chore'], refinementFile: 'refine.md' })
  assert.equal(firm.error, null)
  assert.equal(writeCalls(firm.io).length, 2)
  refuses(await create({ labels: ['size:S', 'size:M'], refinementFile: 'refine.md' }), /size:/)
})

test('issue create: a note and a PRD need no size label', async () => {
  const note = await create({ bodyFile: 'note.md', labels: [] })
  assert.equal(note.error, null)
  assert.equal(gh(note.io).length, 1)
  const prd = await create({ title: '[PRD] Team', labels: [] })
  assert.equal(prd.error, null)
  assert.equal(gh(prd.io).length, 1)
})

test('issue create: refuses a write-rule problem in title, body or refinement', async () => {
  refuses(await create({ title: 'feat: closes #5' }), CLOSES_5)
  refuses(await create({ bodyFile: 'closing.md' }), CLOSES_5)
  refuses(await create({ refinementFile: 'closing.md' }), CLOSES_5)
  refuses(await create({ bodyFile: 'path.md' }), /./)
})

test('issue create: a refusal names every problem', async () => {
  const result = await create({ title: 'feat: closes #5', milestone: 'Later', labels: [] })
  refuses(result, CLOSES_5)
  assert.match(result.error.message, /milestone/)
  assert.match(result.error.message, /size:/)
})

test('issue create: --dry-run writes nothing', async () => {
  const { io, error } = await create({ dryRun: true, refinementFile: 'refine.md' })
  assert.equal(error, null)
  assert.deepEqual(writeCalls(io), [])
  assert.match(io.output.join('\n'), /Would run: gh issue create/)
})

test('issue create: an output without an issue URL throws before the refinement comment', async () => {
  const { io, error } = await exec('issueCreate', {
    args: { ...CREATE, refinementFile: 'refine.md' },
    responses: { ...CREATE_GH, 'gh issue create': 'something odd\n' },
  })
  assert.match(error.message, /something odd/)
  assert.deepEqual(
    gh(io).filter((c) => c.startsWith('gh issue comment')),
    [],
  )
})

test('issue create: a failed refinement comment still names the created issue', async () => {
  const { error } = await exec('issueCreate', {
    args: { ...CREATE, refinementFile: 'refine.md' },
    responses: { ...CREATE_GH, 'gh issue comment': new Error('HTTP 502') },
  })
  assert.match(error.message, /Created #77 .*HTTP 502/)
})

// issue comment
const bot = { login: 'workampo-agents[bot]', type: 'Bot' }
const comment = (id, { user = bot, body = '## Work log\nold' } = {}) => ({
  id,
  html_url: `${COMMENT_URL}${id}`,
  user,
  body,
})
// The PATCH answers with the comment it edited, so the URL can come from there or from the read.
const comments = (list) => ({
  [COMMENTS]: commentsOf([{ number: 15, comments: list }]),
  'gh api -X PATCH': (args) => JSON.stringify(list.find((c) => args[3].endsWith(`/${c.id}`))),
  'gh issue comment': `${COMMENT_URL}90\n`,
})
const talk = (args, list = []) =>
  exec('issueComment', {
    args: { numbers: [15], bodyFile: 'log.md', ...args },
    responses: comments(list),
  })

test('issue comment: without --replace it posts and prints the comment URL', async () => {
  const { io, error } = await talk({ json: true })
  assert.equal(error, null)
  assert.deepEqual(gh(io), [`gh issue comment 15 --repo ${R} --body-file log.md`])
  assert.deepEqual(io.output, [
    JSON.stringify({ number: 15, url: `${COMMENT_URL}90`, replaced: false }),
  ])
})

test('issue comment --replace: edits only the newest bot comment with the same first line', async () => {
  const list = [
    comment(1),
    comment(2),
    comment(3, { body: '## Other\nx' }),
    comment(4, { user: { login: 'workampo-agents', type: 'User' } }),
    comment(5, { user: { login: 'someone', type: 'User' } }),
    comment(6, { user: { login: 'other-app[bot]', type: 'Bot' } }),
  ]
  const { io, error } = await talk({ replace: true, json: true }, list)
  assert.equal(error, null)
  assert.deepEqual(gh(io), [
    `gh api repos/${R}/issues/15/comments --paginate --jq .[]`,
    `gh api -X PATCH repos/${R}/issues/comments/2 -F body=@log.md`,
  ])
  assert.deepEqual(io.output, [
    JSON.stringify({ number: 15, url: `${COMMENT_URL}2`, replaced: true }),
  ])
})

test('issue comment --replace: posts a new comment when no bot comment matches', async () => {
  const list = [
    comment(4, { user: { login: 'workampo-agents', type: 'User' } }),
    comment(5, { user: { login: 'someone', type: 'User' } }),
  ]
  const { io, error } = await talk({ replace: true, json: true }, list)
  assert.equal(error, null)
  assert.deepEqual(gh(io), [
    `gh api repos/${R}/issues/15/comments --paginate --jq .[]`,
    `gh issue comment 15 --repo ${R} --body-file log.md`,
  ])
  assert.equal(JSON.parse(io.output[0]).replaced, false)
})

test('issue comment: refuses a closing keyword or a machine path, with no write', async () => {
  refuses(await talk({ bodyFile: 'closing.md' }), CLOSES_5)
  refuses(await talk({ bodyFile: 'path.md', replace: true }, [comment(1)]), /./)
})

test('issue comment: --dry-run writes nothing', async () => {
  const plain = await talk({ dryRun: true })
  assert.equal(plain.error, null)
  assert.deepEqual(writeCalls(plain.io), [])
  const replace = await talk({ dryRun: true, replace: true }, [comment(2)])
  assert.equal(replace.error, null)
  assert.deepEqual(writeCalls(replace.io), [])
})

// issue edit
const view = (over = {}) => ({
  title: 'Old title',
  body: 'Old body',
  labels: [{ name: 'size:S' }, { name: 'type:chore' }],
  milestone: { title: 'MVP' },
  ...over,
})
const edit = (args, issue = view()) =>
  exec('issueEdit', {
    args: { numbers: [15], labels: [], removeLabels: [], ...args },
    responses: { 'gh issue view': issue, 'gh issue edit': `https://github.com/${R}/issues/15\n` },
  })
const VIEW = `gh issue view 15 --repo ${R} --json title,body,labels,milestone`

test('issue edit: adding a size label removes the other size labels in the same call', async () => {
  const issue = view({ labels: [{ name: 'size:S' }, { name: 'size:L' }, { name: 'type:chore' }] })
  const { io, error } = await edit({ labels: ['size:M'], json: true }, issue)
  assert.equal(error, null)
  assert.deepEqual(gh(io), [
    VIEW,
    `gh issue edit 15 --repo ${R} --add-label size:M --remove-label size:S --remove-label size:L`,
  ])
  assert.deepEqual(io.output, [
    JSON.stringify({ number: 15, url: `https://github.com/${R}/issues/15` }),
  ])
})

test('issue edit: title, body, milestone and labels go in one call', async () => {
  const { io, error } = await edit({
    title: 'New title',
    bodyFile: 'body.md',
    milestone: 'Post-MVP',
    labels: ['area:companies'],
    removeLabels: ['type:chore'],
  })
  assert.equal(error, null)
  assert.deepEqual(gh(io), [
    VIEW,
    `gh issue edit 15 --repo ${R} --title New title --body-file body.md --milestone Post-MVP --add-label area:companies --remove-label type:chore`,
  ])
})

test('issue edit: refuses a write-rule problem in the new title or body', async () => {
  refuses(await edit({ title: 'it closes #5' }), CLOSES_5)
  refuses(await edit({ bodyFile: 'closing.md' }), CLOSES_5)
  refuses(await edit({ bodyFile: 'path.md' }), /./)
})

test('issue edit: refuses a result with no milestone, a wrong one, or no size label', async () => {
  refuses(await edit({ title: 'x' }, view({ milestone: null })), /milestone/)
  refuses(await edit({ milestone: 'Later' }), /milestone/)
  refuses(await edit({ removeLabels: ['size:S'] }), /size:/)
})

test('issue edit: the note and PRD exceptions are judged on the resulting title and body', async () => {
  const bare = view({ labels: [] })
  assert.equal((await edit({ bodyFile: 'note.md' }, bare)).error, null)
  assert.equal((await edit({ title: '[PRD] Team' }, bare)).error, null)
})

test('issue edit: a ticket still waiting for its size may be edited without one', async () => {
  const bare = view({ labels: [] })
  assert.equal((await edit({ title: 'plain' }, bare)).error, null)
  refuses(await edit({ labels: ['size:S', 'size:M'] }, bare), /size:/)
})

test('issue edit: --dry-run reads but writes nothing', async () => {
  const { io, error } = await edit({ labels: ['size:M'], dryRun: true })
  assert.equal(error, null)
  assert.deepEqual(gh(io), [VIEW])
  assert.deepEqual(writeCalls(io), [])
})

test('issue edit: a label the issue already has is not counted twice', async () => {
  const { io, error } = await edit({ labels: ['size:S'], json: true })
  assert.equal(error, null)
  assert.equal(writeCalls(io).length, 1)
})

test('--dry-run --json prints only the object each issue verb would return', async () => {
  const dry = { dryRun: true, json: true }
  const outputs = [
    (await create({ ...dry, refinementFile: 'refine.md' })).io.output,
    (await talk(dry)).io.output,
    (await talk({ ...dry, replace: true }, [comment(2)])).io.output,
    (await edit({ ...dry, labels: ['size:M'] })).io.output,
  ]
  for (const output of outputs) {
    assert.equal(output.length, 1, output.join('\n'))
    assert.equal(JSON.parse(output[0]).dryRun, true)
  }
})
