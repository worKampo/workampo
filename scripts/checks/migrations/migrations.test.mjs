import assert from 'node:assert/strict'
import { test } from 'node:test'
import { context } from '../pr/pr.test-support.mjs'
import { check, name, RELEASERS } from './migrations.mjs'

const GLOBAL = 'packages/db/migrations/global.d1'
const NEW = `${GLOBAL}/0012_drop_users_name.sql`
const CONTRACT = '-- ticket: #60\n-- contract: #50\nALTER TABLE `users` DROP COLUMN `name`;'

// files: [{ status, paths, text }]; text is what `git show head:<last path>` returns.
function ctxWith(files, options = {}) {
  const { issues = {}, branch = 'feature/226-core-prefix', adr = '' } = options
  const { project = 'customers: false' } = options
  const calls = []
  const ctx = context({
    calls,
    env: { HEAD_REF: branch },
    routes: [
      [/^git show base:docs\/adr\/0033-expand-contract-migrations\.md$/, adr],
      [/^git show base:project\.yaml$/, project],
      [
        /^git diff --name-status -z/,
        `${files.flatMap((f) => [f.status, ...f.paths]).join('\0')}\0`,
      ],
      ...files
        .filter((f) => f.text)
        .map(({ paths, text }) => [new RegExp(`^git show head:${paths.at(-1)}$`), text]),
      ...Object.entries(issues).map(([n, issue]) => [
        new RegExp(`^gh api repos/worKampo/workampo/issues/${n}(\\s|$)`),
        JSON.stringify(issue),
      ]),
    ],
  })
  return { ctx, calls }
}
const errorsOf = (ctx) => check(ctx)

test('exports the check name', async () => {
  assert.equal(typeof name, 'string')
  assert.ok(name.length > 0)
})

test('editing, deleting or renaming an applied migration fails', async () => {
  for (const entry of [
    { status: 'M', paths: [`${GLOBAL}/0003_x.sql`] },
    { status: 'D', paths: [`${GLOBAL}/0003_x.sql`] },
    { status: 'R', paths: [`${GLOBAL}/0003_x.sql`, `${GLOBAL}/0003_y.sql`] },
    { status: 'M', paths: ['packages/db/migrations/shard.d1/0003_x.sql'] },
  ]) {
    const errors = await errorsOf(ctxWith([entry]).ctx)
    assert.equal(errors.length, 1, JSON.stringify(entry))
    assert.match(errors[0], /0003_x\.sql/)
  }
})

const RESTART = '## Updates\n\n- In force: `ADR-0033 restart: ticket 805`.\n'
const EDITED = { status: 'M', paths: [`${GLOBAL}/0000_z.sql`] }
const RESTARTED = [
  { status: 'D', paths: [`${GLOBAL}/0003_x.sql`] },
  { status: 'R', paths: [`${GLOBAL}/0004_x.sql`, `${GLOBAL}/0001_y.sql`] },
  { status: 'A', paths: [`${GLOBAL}/0002_w.sql`], text: '-- ticket: #805\nCREATE TABLE `w` (id);' },
]

test("the ticket master's ADR-0033 names may write the migrations again", () => {
  const { ctx } = ctxWith(RESTARTED, { branch: 'feature/805-clean', adr: RESTART })
  assert.deepEqual(errorsOf(ctx), [])
})

test('E6 a restart fails without its marker on master, with customers, or editing under the same name', () => {
  const branch = 'feature/805-clean'
  for (const [entries, options, count] of [
    [RESTARTED, { branch: 'feature/300-other', adr: RESTART }, 2],
    [RESTARTED, { branch, adr: '## Updates\n\n- 2026-12-31 (ticket 805).\n' }, 2],
    [RESTARTED, { branch, adr: RESTART.replace('restart', 'exception') }, 2],
    [RESTARTED, { branch, adr: RESTART, project: 'customers: true' }, 2],
    [RESTARTED, { branch, adr: RESTART, project: 'name: workampo' }, 2],
    // A database that applied the edited one would believe it is up to date.
    [[EDITED], { branch, adr: RESTART }, 1],
    [[...RESTARTED, EDITED], { branch, adr: RESTART }, 1],
  ])
    assert.equal(errorsOf(ctxWith(entries, options).ctx).length, count, JSON.stringify(options))
})

test('meta/, other .sql files and added migrations are not edits', async () => {
  const { ctx } = ctxWith([
    { status: 'M', paths: [`${GLOBAL}/meta/_journal.json`] },
    { status: 'A', paths: [`${GLOBAL}/meta/0012_snapshot.json`] },
    { status: 'M', paths: ['scripts/db/fixtures/seed.sql'] },
    {
      status: 'A',
      paths: [`${GLOBAL}/0012_add_users_title.sql`],
      text: '-- ticket: #138\nALTER TABLE `users` ADD `title` text;',
    },
  ])
  assert.deepEqual(errorsOf(ctx), [])
})

const closedBy = (login) => ({ state: 'closed', state_reason: 'completed', closed_by: { login } })

test('a contraction passes when the project closed its Migrate issue as completed', () => {
  for (const login of RELEASERS) {
    const { ctx } = ctxWith([{ status: 'A', paths: [NEW], text: CONTRACT }], {
      issues: { 50: closedBy(login) },
    })
    assert.deepEqual(errorsOf(ctx), [], login)
  }
})

test('a contraction fails while its Migrate issue is open, not planned or closed by a stranger', () => {
  for (const issue of [
    { state: 'open', state_reason: null, closed_by: null },
    { ...closedBy('github-actions[bot]'), state_reason: 'not_planned' },
    closedBy('someone-else'),
  ]) {
    const { ctx } = ctxWith([{ status: 'A', paths: [NEW], text: CONTRACT }], {
      issues: { 50: issue },
    })
    const errors = errorsOf(ctx)
    assert.equal(errors.length, 1, JSON.stringify(issue))
    assert.match(errors[0], /#50/)
    assert.match(errors[0], /0012_drop_users_name\.sql/)
  }
})

const EXCEPTION_FILE = `${GLOBAL}/0012_rename_users.sql`
const EXCEPTION_TEXT = [
  '-- ticket: #226',
  '-- contract: ADR-0033 exception',
  'ALTER TABLE `users` RENAME TO `core_users`;',
].join('\n')
const GRANTED = '## Updates\n\n- In force: `ADR-0033 exception: ticket 226`.\n'

test("the ADR-0033 exception passes on its ticket's branch when master grants it", () => {
  const { ctx, calls } = ctxWith([{ status: 'A', paths: [EXCEPTION_FILE], text: EXCEPTION_TEXT }], {
    adr: GRANTED,
  })
  assert.deepEqual(errorsOf(ctx), [])
  assert.ok(!calls.some((line) => line.startsWith('gh ')), calls.join('\n'))
})

test('the ADR-0033 exception fails on another branch or when only the PR grants it', () => {
  for (const options of [
    { branch: 'feature/300-other', adr: GRANTED },
    { adr: '## Updates\n\n- 2026-12-01 (the person, ticket 226): no marker.\n' },
  ]) {
    const { ctx } = ctxWith(
      [{ status: 'A', paths: [EXCEPTION_FILE], text: EXCEPTION_TEXT }],
      options,
    )
    const errors = errorsOf(ctx)
    assert.equal(errors.length, 1, JSON.stringify(options))
    assert.match(errors[0], /0012_rename_users\.sql/)
  }
})
