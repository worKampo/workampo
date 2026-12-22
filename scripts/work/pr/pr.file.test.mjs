// Note 618: the session writes the PR's title and summary in .work/pr-<n>.md while it works, and
// `pnpm work pr` reads them without --title or --body-file.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { TOKEN } from '../test-support/fake-io.mjs'
import { CONFIG } from '../test-support/fixtures.mjs'
import { pr } from './pr.mjs'
import { prFakeIo, prResponses } from './pr.test-support.mjs'
import { parsePrFile } from './pr-text/pr-text.mjs'

const TITLE = 'feat(members): invite by email'
const prIo = (files) =>
  prFakeIo(prResponses({ plan: 'Design.', tasks: '# Tasks' }), {
    env: { GH_TOKEN: TOKEN },
    files,
  })
const said = (io, text) =>
  [...io.output, ...io.calls.map((call) => call.join(' '))].some((line) => line.includes(text))
const body = (io) =>
  Object.entries(io.writes).find(([path]) => /workampo-pr-15\.md$/.test(path))?.[1]

test('the PR file gives the title on its first line, a leading # dropped, and the summary under it', () => {
  assert.deepEqual(parsePrFile(`\n# ${TITLE}\n\nAdds invitations.\n\nAnd more.\n`), {
    title: TITLE,
    summary: 'Adds invitations.\n\nAnd more.',
  })
  assert.deepEqual(parsePrFile(TITLE), { title: TITLE, summary: null })
  assert.equal(parsePrFile(null), null)
})

test('pr with neither --title nor --body-file reads both from .work/pr-<n>.md', () => {
  const io = prIo({ '.work/pr-15.md': `# ${TITLE}\n\nAdds invitations.\n` })
  pr(io, { args: { numbers: [] }, config: CONFIG })
  assert.ok(said(io, TITLE))
  assert.match(body(io), /## Summary\n\nAdds invitations\./)
})

test('--title and --body-file win over the PR file', () => {
  const io = prIo({ '.work/pr-15.md': `# ${TITLE}\n\nFrom the file.\n`, 'given.md': 'Given.' })
  const args = { numbers: [], title: 'fix: given title', bodyFile: 'given.md' }
  pr(io, { args, config: CONFIG })
  assert.ok(said(io, 'fix: given title'))
  assert.match(body(io), /## Summary\n\nGiven\./)
})

test("another ticket's PR file is not read: no summary is refused before any check", () => {
  const io = prIo({ '.work/pr-14.md': `# ${TITLE}\n\nNot this ticket.\n` })
  assert.throws(
    () => pr(io, { args: { numbers: [] }, config: CONFIG }),
    /summary is empty: write it under the title in \.work\/pr-15\.md[\s\S]*needs --title/,
  )
  assert.ok(!io.calls.some((call) => call.join(' ').startsWith('pnpm check')))
})
