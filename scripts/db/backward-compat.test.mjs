import assert from 'node:assert/strict'
import { test } from 'node:test'

const TODO = { todo: 'ticket 138' }
// A variable specifier keeps knip quiet until backward-compat.mjs exists; the todo marks go with it (ticket 138).
const MODULE = './backward-compat.mjs'
const GLOBAL = 'packages/db/migrations/global.d1'
const SHARD = 'packages/db/migrations/shard.d1'
const load = () => import(MODULE)

test('new migrations are the added .sql files under packages/db/migrations', TODO, async () => {
  const { newMigrations } = await load()
  const entries = [
    { status: 'A', paths: [`${GLOBAL}/0012_add_users_title.sql`] },
    { status: 'A', paths: [`${SHARD}/0003_create_teams.sql`] },
    { status: 'A', paths: [`${GLOBAL}/meta/0012_snapshot.json`] },
    { status: 'M', paths: [`${GLOBAL}/meta/_journal.json`] },
    { status: 'M', paths: [`${GLOBAL}/0011_add_users_language.sql`] },
    { status: 'D', paths: [`${GLOBAL}/0010_add_users_name.sql`] },
    { status: 'A', paths: ['scripts/db/fixtures/seed.sql'] },
    { status: 'A', paths: [`${GLOBAL}/README.md`] },
  ]
  assert.deepEqual(newMigrations(entries), [
    `${GLOBAL}/0012_add_users_title.sql`,
    `${SHARD}/0003_create_teams.sql`,
  ])
  assert.deepEqual(newMigrations([]), [])
})

test('without new migrations the compat test is skipped', TODO, async () => {
  const { compatPlan } = await load()
  const plan = compatPlan([], () => assert.fail('reads no file'))
  assert.equal(plan.action, 'skip')
  assert.equal(typeof plan.reason, 'string')
  assert.ok(plan.reason.length > 0)
})

test('a new migration with the ADR-0033 exception skips it with a notice', TODO, async () => {
  const { compatPlan } = await load()
  const texts = {
    [`${GLOBAL}/0012_add_users_title.sql`]: '-- ticket: #226\nALTER TABLE `users` ADD `t` text;',
    [`${GLOBAL}/0013_rename_users.sql`]:
      '-- ticket: #226\n-- contract: ADR-0033 exception\nALTER TABLE `users` RENAME TO `core_users`;',
  }
  const plan = compatPlan(Object.keys(texts), (path) => texts[path])
  assert.equal(plan.action, 'skip')
  assert.match(plan.reason, /exception/i)
  assert.match(plan.reason, /0013_rename_users\.sql/)
})

test('new migrations without the exception run the compat test', TODO, async () => {
  const { compatPlan } = await load()
  const texts = {
    [`${GLOBAL}/0012_add_users_title.sql`]: '-- ticket: #60\nALTER TABLE `users` ADD `t` text;',
    [`${SHARD}/0003_drop_units_name.sql`]:
      '-- ticket: #61\n-- contract: #50\nALTER TABLE `units` DROP COLUMN `name`;',
  }
  assert.deepEqual(
    compatPlan(Object.keys(texts), (path) => texts[path]),
    { action: 'run' },
  )
})
