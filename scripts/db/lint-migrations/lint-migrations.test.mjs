import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'

import { lintMigrations } from './lint-migrations.mjs'

const ROOT = new URL('../../../', import.meta.url)

const ADR = `# ADR-0033: Expand/contract migrations

## Decision

- An old note: \`ADR-0033 exception: ticket 7\`.

## Updates

- 2026-12-01 (the person, ticket 224): one exception, the rename of the tables (ticket 226).
- 2026-12-03 (the person, ticket 138): in force \`ADR-0033 exception: ticket 226\`.

## Consequences

- Nothing for \`ADR-0033 exception: ticket 8\`.
`

const CREATE_USERS =
  'CREATE TABLE `users` (\n\t`id` text PRIMARY KEY NOT NULL,\n\t`email` text NOT NULL\n);'

const sql = (headers, ...statements) =>
  [...headers, statements.join('\n--> statement-breakpoint\n')].join('\n')
const migration = (text, { file = '0012_x.sql', kind = 'global' } = {}) => ({ kind, file, text })
const lint = (migrations, adr = ADR) => lintMigrations(migrations, adr)
const lintOne = (text, adr) => lint([migration(text)], adr)

async function assertFails(text, adr) {
  const errors = await lintOne(text, adr)
  assert.ok(errors.length > 0, `expected an error for:\n${text}`)
  for (const error of errors) {
    assert.match(error, /global/)
    assert.match(error, /0012_x\.sql/)
  }
}
const assertPasses = async (text, adr) => assert.deepEqual(await lintOne(text, adr), [])

const REBUILD = [
  'PRAGMA foreign_keys=OFF;',
  'CREATE TABLE `__new_users` (\n\t`id` text PRIMARY KEY NOT NULL,\n\t`email` text NOT NULL\n);',
  'INSERT INTO `__new_users`("id", "email") SELECT "id", "email" FROM `users`;',
  'DROP TABLE `users`;',
  'ALTER TABLE `__new_users` RENAME TO `users`;',
  'PRAGMA foreign_keys=ON;',
  'CREATE UNIQUE INDEX `uq_users__email` ON `users` (`email`);',
]

test('every migration starts with a well-formed ticket header', async () => {
  await assertPasses(sql(['-- ticket: #96'], CREATE_USERS))
  for (const headers of [
    [],
    ['-- ticket: 96'],
    ['-- ticket #96'],
    ['-- ticket: #'],
    ['-- ticket: #abc'],
    ['-- a comment', '-- ticket: #96'],
  ])
    await assertFails(sql(headers, CREATE_USERS))
})

test('a migration touches one table, with its indexes and data', async () => {
  await assertPasses(
    sql(
      ['-- ticket: #96'],
      CREATE_USERS,
      'CREATE UNIQUE INDEX `uq_users__email` ON `users` (`email`);',
      'CREATE INDEX `idx_users__id` ON `users` (`id`);',
      "INSERT INTO `users` (`id`, `email`) VALUES ('u1', 'a@example.com') ON CONFLICT DO NOTHING;",
      "UPDATE `users` SET `email` = 'x' WHERE `id` = 'u1';",
      "DELETE FROM `users` WHERE `id` = 'u2';",
    ),
  )
  await assertPasses(sql(['-- ticket: #96'], 'ALTER TABLE `users` ADD `name` text;'))
})

test('a foreign key or a constraint does not name a second table', async () => {
  await assertPasses(
    sql(
      ['-- ticket: #96'],
      'CREATE TABLE `sessions` (\n\t`id` text PRIMARY KEY NOT NULL,\n\t`user_id` text NOT NULL,\n\tFOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,\n\tCONSTRAINT "sessions_id" CHECK("sessions"."id" <> \'\')\n);',
      'CREATE INDEX `idx_sessions__user_id` ON `sessions` (`user_id`);',
    ),
  )
})

test('a migration that names two tables fails', async () => {
  for (const second of [
    'CREATE TABLE `sessions` (\n\t`id` text PRIMARY KEY NOT NULL\n);',
    'ALTER TABLE `sessions` ADD `name` text;',
    'CREATE INDEX `idx_sessions__id` ON `sessions` (`id`);',
    "INSERT INTO `sessions` (`id`) VALUES ('s1');",
    "UPDATE `sessions` SET `id` = 's2';",
    "DELETE FROM `sessions` WHERE `id` = 's1';",
  ])
    await assertFails(sql(['-- ticket: #96'], CREATE_USERS, second))
})

test('comments and string literals are not statements', async () => {
  await assertPasses(
    sql(
      ['-- ticket: #96'],
      "INSERT INTO `users` (`id`, `email`) VALUES ('Rename later', 'drop table x');",
      'ALTER TABLE `users` ADD `x` text; -- drop column y later',
      '/* DROP TABLE old */',
    ),
  )
})

test('an UPDATE after a WITH clause or with OR still names its table', async () => {
  for (const second of [
    "WITH d AS (SELECT 'x' AS t)\nUPDATE units SET t = (SELECT t FROM d);",
    "UPDATE OR IGNORE units SET t = 'x';",
  ])
    await assertFails(sql(['-- ticket: #96'], "UPDATE users SET t = 'x';", second))
})

test('blank lines may separate the headers', async () => {
  await assertPasses(sql(['-- ticket: #96', '', '-- contract: #50'], 'DROP TABLE `users`;'))
})

test('a quoted identifier with "--" is no comment', async () => {
  await assertFails(sql(['-- ticket: #96'], 'ALTER TABLE "users--archive" DROP COLUMN name;'))
})

test('a unique index after CREATE TABLE IF NOT EXISTS is a contraction', async () => {
  await assertFails(
    sql(
      ['-- ticket: #96'],
      'CREATE TABLE IF NOT EXISTS users (id text, email text);',
      'CREATE UNIQUE INDEX uq_users_email ON users(email);',
    ),
  )
})

test('a schema prefix or REPLACE INTO still names the table', async () => {
  await assertFails(
    sql(
      ['-- ticket: #96'],
      'ALTER TABLE main.users ADD `x` text;',
      'ALTER TABLE main.units ADD `y` text;',
    ),
  )
  await assertFails(
    sql(['-- ticket: #96'], CREATE_USERS, "REPLACE INTO `units` (`id`) VALUES ('u');"),
  )
})

test('bracketed, quoted or schema-qualified names are still read', async () => {
  await assertFails(sql(['-- ticket: #96'], 'CREATE TABLE [a](id);', 'CREATE TABLE [b](id);'))
  await assertFails(sql(['-- ticket: #96'], 'CREATE TABLE "t-a"(id);', 'CREATE TABLE "t-b"(id);'))
  for (const index of [
    'CREATE UNIQUE INDEX uq ON [users](email);',
    'CREATE UNIQUE INDEX main.uq ON users(email);',
    'CREATE UNIQUE INDEX "main"."uq" ON "users"(email);',
    'CREATE UNIQUE INDEX "uq-x" ON users(email);',
  ])
    await assertFails(sql(['-- ticket: #96'], index))
  await assertFails(sql(['-- ticket: #96'], 'ALTER TABLE "my users" DROP COLUMN x;'))
})

test('a renamed table keeps being one table under its new name', async () => {
  await assertPasses(
    sql(
      ['-- ticket: #226', '-- contract: ADR-0033 exception'],
      'ALTER TABLE `users` RENAME TO `core_users`;',
      'DROP INDEX `uq_users__email`;',
      'CREATE UNIQUE INDEX `uq_core_users__email` ON `core_users` (`email`);',
    ),
  )
})

test('a column named like a keyword is no contraction', async () => {
  await assertPasses(sql(['-- ticket: #96'], 'ALTER TABLE `users` ADD `rename` text;'))
})

test('a contraction without a contract header fails', async () => {
  for (const statements of [
    ['DROP TABLE `users`;'],
    ['ALTER TABLE `users` DROP COLUMN `name`;'],
    ['ALTER TABLE `users` DROP `name`;'],
    ['ALTER TABLE `users` RENAME COLUMN `name` TO `display_name`;'],
    ['ALTER TABLE `users` RENAME TO `people`;'],
    REBUILD,
    ['CREATE UNIQUE INDEX `uq_users__email` ON `users` (`email`);'],
  ])
    await assertFails(sql(['-- ticket: #96'], ...statements))
})

test('a unique index in the same file as its table is not a contraction', async () => {
  await assertPasses(
    sql(
      ['-- ticket: #96'],
      CREATE_USERS,
      'CREATE UNIQUE INDEX `uq_users__email` ON `users` (`email`);',
    ),
  )
})

test('a contraction with "-- contract: #M" passes locally', async () => {
  const headers = ['-- ticket: #96', '-- contract: #50']
  await assertPasses(sql(headers, 'ALTER TABLE `users` DROP COLUMN `name`;'))
  await assertPasses(sql(headers, 'DROP TABLE `users`;'))
  await assertPasses(sql(headers, 'CREATE UNIQUE INDEX `uq_users__email` ON `users` (`email`);'))
  // The rebuild names `__new_users` and `users`: still one table.
  await assertPasses(sql(headers, ...REBUILD))
})

test('a contract header without a contraction fails', async () => {
  await assertFails(sql(['-- ticket: #96', '-- contract: #50'], CREATE_USERS))
  await assertFails(
    sql(['-- ticket: #96', '-- contract: #50'], 'ALTER TABLE `users` ADD `x` text;'),
  )
})

test('the ADR-0033 exception needs its marker in the "Updates" section', async () => {
  const exception = (ticket) =>
    sql(
      [`-- ticket: #${ticket}`, '-- contract: ADR-0033 exception'],
      'ALTER TABLE `users` RENAME TO `core_users`;',
    )
  await assertPasses(exception(226))
  // 7 and 8 have the marker outside "Updates"; 22 is only a prefix of 226; 224 and 138 are
  // named in "Updates" without the marker.
  for (const ticket of [7, 8, 22, 138, 224, 999]) await assertFails(exception(ticket))
  await assertFails(exception(226), ADR.replace('## Updates', '## Notes'))
})

test('the real ADR-0033 accepts the exception only for the tickets it names', async () => {
  const adr = readFileSync(new URL('docs/adr/0033-expand-contract-migrations.md', ROOT), 'utf8')
  const exception = (ticket) =>
    sql(
      [`-- ticket: #${ticket}`, '-- contract: ADR-0033 exception'],
      'ALTER TABLE `users` RENAME TO `core_users`;',
    )
  for (const ticket of [226, 765, 655, 762, 766, 764]) await assertPasses(exception(ticket), adr)
  for (const ticket of [138, 224, 761, 999]) await assertFails(exception(ticket), adr)
})

test('errors name the database and the file', async () => {
  const errors = await lint([
    migration(sql(['-- ticket: #90'], CREATE_USERS), {
      file: '0000_create_users.sql',
      kind: 'shard',
    }),
    migration('DROP TABLE `users`;', { file: '0001_drop_users.sql', kind: 'shard' }),
  ])
  assert.ok(errors.length > 0)
  for (const error of errors) {
    assert.match(error, /shard/)
    assert.match(error, /0001_drop_users\.sql/)
  }
})

test("the repository's migrations pass", async () => {
  const migrations = ['global', 'shard'].flatMap((kind) => {
    const dir = new URL(`packages/db/migrations/${kind}.d1/`, ROOT)
    return readdirSync(dir)
      .filter((file) => file.endsWith('.sql'))
      .sort()
      .map((file) => migration(readFileSync(new URL(file, dir), 'utf8'), { file, kind }))
  })
  assert.ok(migrations.length > 0)
  const adr = readFileSync(new URL('docs/adr/0033-expand-contract-migrations.md', ROOT), 'utf8')
  assert.deepEqual(await lint(migrations, adr), [])
})
