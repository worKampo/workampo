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
    'PRD: none\nTicket #15\n\n## Summary\n\nAdds X.\n',
  )
  assert.equal(
    prBody({ number: 15, parent: null, summary: '## Summary\n\nAdds X.\n' }),
    'PRD: none\nTicket #15\n\n## Summary\n\nAdds X.\n',
  )
  assert.equal(
    prBody({ number: 15, parent: null, summary: '## Summary\n\n    indented\n' }),
    'PRD: none\nTicket #15\n\n## Summary\n\n    indented\n',
  )
  assert.equal(
    prBody({ number: 15, parent: null, summary: '    ## Summary\n    code\n' }),
    'PRD: none\nTicket #15\n\n## Summary\n\n    ## Summary\n    code\n',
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
