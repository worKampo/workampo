import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseRefs } from '../../smoke/smoke.verification-comment.mjs'
import { fixBody, fixMessage, fixTitle, forceTitle, isGoodTitle } from './message.mjs'

test('a title loses its capital and its full stop, and an acronym keeps its own', () => {
  assert.equal(
    fixTitle('# Feat(Companies): Accept an invitation.'),
    'feat(companies): accept an invitation',
  )
  assert.equal(fixTitle('fix(api): API answers 404'), 'fix(api): API answers 404')
  assert.equal(fixTitle('ci: GitHub runs it twice'), 'ci: GitHub runs it twice')
  assert.equal(fixTitle('A new thing'), 'a new thing')
})

test('a commit without its ticket gets it, beside the other trailers', () => {
  assert.equal(fixMessage('feat(ui): Add it.\n', 412), 'feat(ui): add it\n\nRefs: #412\n')
  assert.equal(
    fixMessage('feat: x\n\nWhy.\n\nCo-Authored-By: A <a@example.com>\n', 412),
    'feat: x\n\nWhy.\n\nCo-Authored-By: A <a@example.com>\nRefs: #412\n',
  )
  const good = 'feat: x\n\nWhy.\n\nRefs: #412\n'
  assert.equal(fixMessage(good, 412), good)
})

test('no word closes a ticket, and the text names only its own', () => {
  assert.deepEqual(parseRefs(fixBody('What.\n\nCloses #412\nRefs: #9', 412)), [412])
  assert.equal(fixBody('It fixes #9 too.', 412), 'It Refs #9 too.\n\nRefs: #412')
})

test('a title closes no ticket, and a message shows no email but the agent’s', () => {
  assert.equal(fixTitle('fix(ui): fixes #9 when empty'), 'fix(ui): refs #9 when empty')
  const [email, agent] = [
    ['someone', 'company.net'].join('@'),
    ['noreply', 'anthropic.com'].join('@'),
  ]
  const message = `fix: x\n\nTold by ${email}.\n\nCo-Authored-By: Claude <${agent}>\n`
  assert.equal(
    fixMessage(message, 412),
    `fix: x\n\nTold by ***.\n\nCo-Authored-By: Claude <${agent}>\nRefs: #412\n`,
  )
})

test('what Git writes, or a branch without a ticket, is left as it is', () => {
  assert.equal(fixMessage("Merge branch 'master' into x\n", 412), "Merge branch 'master' into x\n")
  assert.equal(fixMessage('chore: x\n', null), 'chore: x\n')
  const editor = '# Please enter the commit message\n#\tfile.ts\n'
  assert.equal(fixMessage(`feat: x\n${editor}`, 412), `feat: x\n\nRefs: #412\n${editor}`)
})

test('the last resort fits in 72 characters and cuts no word', () => {
  const words = 'accept an invitation with several accesses and'
  const title = forceTitle(`${words} send the notice to the person who made it`, 'feat')
  assert.equal(title, `feat: ${words} send the notice`)
  assert.equal(isGoodTitle(title), true)
  assert.equal(isGoodTitle(forceTitle(`fix(ui): a thing: ${words} ${words}`, 'fix')), true)
  assert.equal(isGoodTitle('accept an invitation'), false)
})
