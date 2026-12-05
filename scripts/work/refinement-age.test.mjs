import assert from 'node:assert/strict'
import { test } from 'node:test'
import { trustedAuthors } from './github-cli.mjs'
import { namedPaths, pathspec, refinementAge } from './refinement-age.mjs'

const AUTHORS = trustedAuthors({
  github: {
    repository: 'worKampo/workampo',
    account: 'workampo-dev',
    agentsApp: { name: 'workampo-agents' },
  },
})
const NOW = new Date('2026-11-18T10:42:00Z')
const AGENTS = { login: 'workampo-agents[bot]', type: 'Bot' }
const BODY =
  'Changes `scripts/work/work.mjs` › `verify`, `README.md` and the ADRs in `docs/adr/`. Runs `pnpm check` with `--keep-data`.'

const refinement = (created, { updated = created, user = AGENTS } = {}) => ({
  id: 901,
  user,
  body: '## Refinement (2026-11-10)\n\n**Resultado:** Ready',
  created_at: created,
  updated_at: updated,
})
const age = (comments, { laterCommits = [], body = BODY } = {}) =>
  refinementAge({ comments, trustedAuthors: AUTHORS, body, now: NOW, laterCommits })
const assertReview = (result) => {
  assert.equal(result.ok, false)
  for (const item of [/Definition of Ready/, /Context/, /size/i])
    assert.ok(
      result.check.some((line) => item.test(line)),
      `${item} in ${result.check}`,
    )
}

test('a refinement under 14 days with no later commit on a named path is ok', async () => {
  const comment = refinement('2026-11-10T09:00:00Z')
  assert.deepEqual(await age([comment]), { ok: true, comment })
  const thirteenDays = refinement('2026-11-05T12:00:00Z')
  assert.equal((await age([thirteenDays])).ok, true)

  const unnamed = { sha: 'f00d123', date: '2026-11-12T08:00:00Z', files: ['apps/web/src/x.ts'] }
  const before = { sha: 'beef456', date: '2026-11-09T08:00:00Z', files: ['README.md'] }
  assert.equal((await age([comment], { laterCommits: [unnamed, before] })).ok, true)
})

test('a refinement 14, 15 or 100 days old with no later commit on a named path is ok (ADR-0083)', {
  todo: 'ticket 281',
}, async () => {
  for (const created of ['2026-11-04T09:00:00Z', '2026-11-03T10:00:00Z', '2026-08-10T10:00:00Z']) {
    const comment = refinement(created)
    assert.deepEqual(await age([comment]), { ok: true, comment }, created)
  }
  const unnamed = { sha: 'f00d123', date: '2026-11-12T08:00:00Z', files: ['apps/web/src/x.ts'] }
  assert.equal(
    (await age([refinement('2026-08-10T10:00:00Z')], { laterCommits: [unnamed] })).ok,
    true,
  )
})

test('an old refinement followed by a master commit on a named path stops for the commit only', {
  todo: 'ticket 281',
}, async () => {
  const later = [
    { sha: 'abc1234def', date: '2026-11-12T08:00:00Z', files: ['scripts/work/work.mjs'] },
  ]
  const result = await age([refinement('2026-08-10T10:00:00Z')], { laterCommits: later })
  assertReview(result)
  assert.equal(result.comment.id, 901)
  assert.deepEqual(result.reasons, ['master commit abc1234 touches scripts/work/work.mjs.'])
})

test('a later master commit on a path the body names stops, naming commit and path', async () => {
  const comment = refinement('2026-11-10T09:00:00Z')
  const named = [
    { sha: 'abc1234def', date: '2026-11-12T08:00:00Z', files: ['scripts/work/work.mjs'] },
  ]
  const result = await age([comment], { laterCommits: named })
  assertReview(result)
  const reasons = result.reasons.join('\n')
  assert.match(reasons, /abc1234/)
  assert.match(reasons, /scripts\/work\/work\.mjs/)

  // A bare file name counts by its extension; a folder covers the files under it.
  for (const file of ['README.md', 'docs/adr/0020-ticket-lifecycle.md']) {
    const later = [{ sha: 'abc1234def', date: '2026-11-12T08:00:00Z', files: [file] }]
    assert.equal((await age([comment], { laterCommits: later })).ok, false, file)
  }
})

test('backticked tokens without a slash or an extension are not paths', async () => {
  const comment = refinement('2026-11-10T09:00:00Z')
  const later = [{ sha: 'abc1234def', date: '2026-11-12T08:00:00Z', files: ['verify', 'pnpm'] }]
  assert.equal(
    (await age([comment], { laterCommits: later, body: 'Run `verify` with `pnpm`.' })).ok,
    true,
  )
})

test('without a "Refinement" comment by a trusted author it stops and says so', async () => {
  const stranger = refinement('2026-11-10T09:00:00Z', { user: { login: 'someone', type: 'User' } })
  const other = { ...refinement('2026-11-10T09:00:00Z'), body: '## Work log\n- [ ] a' }
  const result = await age([stranger, other])
  assert.equal(result.ok, false)
  assert.equal(result.comment, null)
  assert.match(result.reasons.join('\n'), /no "Refinement" comment/i)
})

test('the date is the last edit of the comment, else its creation', async () => {
  const edited = refinement('2026-10-01T09:00:00Z', { updated: '2026-11-10T09:00:00Z' })
  const beforeEdit = [
    { sha: 'abc1234def', date: '2026-11-08T08:00:00Z', files: ['scripts/work/work.mjs'] },
  ]
  assert.equal((await age([edited], { laterCommits: beforeEdit })).ok, true)
})

test('without an edit the date is the creation: a later named commit after it stops', {
  todo: 'ticket 281',
}, async () => {
  const neverEdited = refinement('2026-10-01T09:00:00Z', { updated: null })
  assert.equal((await age([neverEdited])).ok, true)
  const later = [
    { sha: 'abc1234def', date: '2026-10-02T08:00:00Z', files: ['scripts/work/work.mjs'] },
  ]
  assert.equal((await age([neverEdited], { laterCommits: later })).ok, false)
})

test('only repo-relative tokens are paths: no URLs, absolute or parent paths, globs or placeholders', () => {
  const body = [
    '`../outside-folder`',
    '`/api`',
    '`/assets`',
    '`http://localhost:8787`',
    '`.github/**`',
    '`apps/<app>/x.ts`',
    '`{a,b}.md`',
    '`scripts/work/work.mjs`',
    '`docs/adr/`',
    '`work.test.mjs`',
  ].join(' ')
  assert.deepEqual(namedPaths(body), ['scripts/work/work.mjs', 'docs/adr/', 'work.test.mjs'])
  assert.deepEqual(namedPaths(body).map(pathspec), [
    'scripts/work/work.mjs',
    'docs/adr/',
    ':(glob)**/work.test.mjs',
  ])
})

test('a bare file name matches that name in any folder, and only that name', async () => {
  const comment = refinement('2026-11-10T09:00:00Z')
  const body = 'Tests in `work.test.mjs`.'
  const at = (file) => [{ sha: 'abc1234def', date: '2026-11-12T08:00:00Z', files: [file] }]
  const deep = await age([comment], { laterCommits: at('scripts/work/work.test.mjs'), body })
  assert.equal(deep.ok, false)
  assert.match(deep.reasons.join('\n'), /scripts\/work\/work\.test\.mjs/)
  assert.equal(
    (await age([comment], { laterCommits: at('scripts/work/verify.test.mjs'), body })).ok,
    true,
  )
  assert.equal(
    (await age([comment], { laterCommits: at('scripts/work/my-work.test.mjs'), body })).ok,
    true,
  )
})

test('a leading ./ is dropped, so both spellings match the file git lists', async () => {
  assert.deepEqual(namedPaths('`./scripts/work/work.mjs` `././docs/adr/` `./../x` `./`'), [
    'scripts/work/work.mjs',
    'docs/adr/',
  ])
  const comment = refinement('2026-11-10T09:00:00Z')
  const commits = [
    { sha: 'abc1234def', date: '2026-11-12T08:00:00Z', files: ['scripts/work/work.mjs'] },
  ]
  for (const body of ['`./scripts/work/work.mjs`', '`scripts/work/work.mjs`']) {
    const result = await age([comment], { laterCommits: commits, body })
    assert.equal(result.ok, false, body)
    assert.match(result.reasons.join('\n'), /touches scripts\/work\/work\.mjs/)
  }
})
