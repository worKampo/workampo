import assert from 'node:assert/strict'
import { test } from 'node:test'
import { closeComment } from '../close/close.mjs'
import { progressText } from '../start/start.mjs'
import { ISSUE_15 } from '../test-support/fixtures.mjs'
import { prBody, progressComment, prTitle, tagIssue } from './pr-text.mjs'

test('@wip(#n) becomes @issue(#n) only for the ticket', () => {
  assert.equal(
    tagIssue('@wip(#15)\nRule: a\n@wip(#150)\n@wip(#16)\n@wip(#15)', 15),
    '@issue(#15)\nRule: a\n@wip(#150)\n@wip(#16)\n@issue(#15)',
  )
})

const NO_PLAN =
  '\n## Test plan\n\n- `pnpm check` green.\n- No verification package for this ticket.\n'

test('PR title by type, body with PRD and ticket, close comment', () => {
  assert.equal(prTitle(ISSUE_15), 'feat: invitar por email a los miembros')
  assert.equal(
    prTitle({ title: 'Login fails.', labels: [{ name: 'type:bug' }] }),
    'fix: login fails',
  )
  assert.equal(prTitle({ title: 'Bump x', labels: [{ name: 'type:chore' }] }), 'chore: bump x')
  assert.equal(prTitle({ title: 'Spike', labels: [] }), 'chore: spike')
  assert.equal(
    prTitle(ISSUE_15, 'feat(companies): invite by email'),
    'feat(companies): invite by email',
  )

  assert.match(
    prBody({ number: 15, parent: 12 }),
    /^PRD #12\nTicket #15\n\n## Summary\n\n<!-- .*--body-file/,
  )
  assert.equal(
    prBody({ number: 15, parent: null, summary: 'Adds X.\n' }),
    `PRD: none\nTicket #15\n\n## Summary\n\nAdds X.\n${NO_PLAN}`,
  )
  assert.equal(
    prBody({ number: 15, parent: null, summary: '## Summary\n\nAdds X.\n' }),
    `PRD: none\nTicket #15\n\n## Summary\n\nAdds X.\n${NO_PLAN}`,
  )
  assert.equal(
    prBody({ number: 15, parent: null, summary: '## Summary\n\n    indented\n' }),
    `PRD: none\nTicket #15\n\n## Summary\n\n    indented\n${NO_PLAN}`,
  )
  assert.equal(
    prBody({ number: 15, parent: null, summary: '    ## Summary\n    code\n' }),
    `PRD: none\nTicket #15\n\n## Summary\n\n    ## Summary\n    code\n${NO_PLAN}`,
  )

  assert.equal(closeComment(), 'Closed as completed by `pnpm work close`.')
  assert.match(closeComment('Check X first'), /\n\nProposed learning: Check X first$/)
})

test('the Progress comment of a new PR is at the review step, whatever PROGRESS.md said', () => {
  const progress = progressText({
    number: 7,
    slug: 'x',
    branch: 'feature/7-x',
    size: 'M',
    updated: '2026-11-24 10:00',
  })

  const comment = progressComment(progress, '| ID | Task |\n| T1 | a |')

  assert.match(comment, /^Step: Deliver › Pull request$/m)
  assert.match(comment, /^Next: review rounds with `pnpm work review <pr> --wait`/m)
  assert.doesNotMatch(comment, /Define › Discover/)
  assert.match(comment, /## Tasks\n\n\| ID \| Task \|/)
})

// GitHub reads a bare <pr> as an HTML tag and hides it.
test('progressComment: the review command is code, so GitHub shows <pr>', () => {
  const comment = progressComment('Step: x\nNext: y\n', '')

  assert.match(comment, /^Next: review rounds with `pnpm work review <pr> --wait`/m)
})

test('an empty or blank --title falls back to the generated title', () => {
  for (const title of ['', '   ']) assert.equal(prTitle(ISSUE_15, title), prTitle(ISSUE_15))
})

// Ticket 363: the PR template's "Test plan" section, from what the ticket already knows.
const WORK_LOG_URL = 'https://github.com/worKampo/workampo/issues/15#issuecomment-1'

test('E1: the body has a Test plan with pnpm check and the Work log link', () => {
  assert.equal(
    prBody({ number: 15, parent: 12, summary: 'Adds X.', workLog: WORK_LOG_URL }),
    `PRD #12\nTicket #15\n\n## Summary\n\nAdds X.\n\n## Test plan\n\n- \`pnpm check\` green.\n- Verification package: [the issue's "Work log" comment](${WORK_LOG_URL}).\n`,
  )
})

test('E2: without a Work log the Test plan says there is no verification package', () => {
  assert.equal(
    prBody({ number: 15, parent: 12, summary: 'Adds X.' }),
    'PRD #12\nTicket #15\n\n## Summary\n\nAdds X.\n\n## Test plan\n\n- `pnpm check` green.\n- No verification package for this ticket.\n',
  )
})

test('E3: a summary with its own Test plan keeps it, once', () => {
  const summary = 'Adds X.\n\n## Test plan\n\n- Ran it by hand.'
  const body = prBody({ number: 15, parent: 12, summary, workLog: WORK_LOG_URL })
  assert.equal(body, `PRD #12\nTicket #15\n\n## Summary\n\n${summary}\n`)
  assert.equal(body.match(/## Test plan/g).length, 1)
  // Indented four spaces it is a line of a code block, not a heading: ours is still added.
  assert.match(
    prBody({ number: 15, parent: 12, summary: 'Adds X.\n\n    ## Test plan' }),
    /\n## Test plan\n\n- `pnpm check` green\./,
  )
})

test("E3: a Test plan heading closed with # is the summary's own", () => {
  const summary = 'Adds X.\n\n## Test plan ##\n\n- Ran it by hand.'
  assert.equal(
    prBody({ number: 15, parent: 12, summary }),
    `PRD #12\nTicket #15\n\n## Summary\n\n${summary}\n`,
  )
})

test('E3: a Test plan heading inside a fenced code block is an example: ours is still added', () => {
  for (const fence of ['```', '~~~~']) {
    const summary = `Adds X.\n\n${fence}md\n## Test plan\n${fence}`
    assert.match(
      prBody({ number: 15, parent: 12, summary }),
      /\n## Test plan\n\n- `pnpm check` green\./,
    )
  }
  // After the block closes, a real heading counts again.
  const summary = 'Adds X.\n\n```\n## Test plan\n```\n\n## Test plan\n\n- Ran it by hand.'
  assert.equal(prBody({ number: 15, parent: 12, summary }).match(/## Test plan/g).length, 2)
})
