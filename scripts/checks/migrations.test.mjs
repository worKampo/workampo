import assert from 'node:assert/strict'
import { test } from 'node:test'
import { context } from './test-support.mjs'

const TODO = { todo: 'ticket 138' }
// A variable specifier keeps knip quiet until migrations.mjs exists; the todo marks go with it (ticket 138).
const MODULE = './migrations.mjs'
const GLOBAL = 'packages/db/migrations/global.d1'
const NEW = `${GLOBAL}/0012_drop_users_name.sql`
const CONTRACT = '-- ticket: #60\n-- contract: #50\nALTER TABLE `users` DROP COLUMN `name`;'

// files: [{ status, paths, text }]; text is what `git show head:<last path>` returns.
function ctxWith(files, issues = {}) {
  const calls = []
  const ctx = context({
    calls,
    routes: [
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
const errorsOf = (ctx) => import(MODULE).then(({ check }) => check(ctx).errors)

test('exports the check name', TODO, async () => {
  const { name } = await import(MODULE)
  assert.equal(typeof name, 'string')
  assert.ok(name.length > 0)
})

test('editing, deleting or renaming an applied migration fails', TODO, async () => {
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

test('meta/, other .sql files and added migrations are not edits', TODO, async () => {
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
  assert.deepEqual(await errorsOf(ctx), [])
})

test('a contraction passes when its Migrate issue is closed as completed', TODO, async () => {
  const { ctx } = ctxWith([{ status: 'A', paths: [NEW], text: CONTRACT }], {
    50: { state: 'closed', state_reason: 'completed' },
  })
  assert.deepEqual(await errorsOf(ctx), [])
})

test('a contraction fails while its Migrate issue is open or was not planned', TODO, async () => {
  for (const issue of [
    { state: 'open', state_reason: null },
    { state: 'closed', state_reason: 'not_planned' },
  ]) {
    const { ctx } = ctxWith([{ status: 'A', paths: [NEW], text: CONTRACT }], { 50: issue })
    const errors = await errorsOf(ctx)
    assert.equal(errors.length, 1, JSON.stringify(issue))
    assert.match(errors[0], /#50/)
    assert.match(errors[0], /0012_drop_users_name\.sql/)
  }
})

test('the ADR-0033 exception is left to the lint and reads no issue', TODO, async () => {
  const text =
    '-- ticket: #226\n-- contract: ADR-0033 exception\nALTER TABLE `users` RENAME TO `core_users`;'
  const { ctx, calls } = ctxWith([
    { status: 'A', paths: [`${GLOBAL}/0012_rename_users.sql`], text },
  ])
  assert.deepEqual(await errorsOf(ctx), [])
  assert.ok(!calls.some((line) => line.startsWith('gh ')), calls.join('\n'))
})
