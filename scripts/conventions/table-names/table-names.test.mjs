import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { conventionErrors } from '../conventions.mjs'
import { PLURAL_TABLES, tableNameErrors } from './table-names.mjs'

const ROOT = fileURLToPath(new URL('../../..', import.meta.url))
const SCHEMA = 'modules/_core/src/server/db/schema'
const GLOBAL = `${SCHEMA}/global.d1.ts`

const table = (name) => `export const t = sqliteTable(\n  '${name}',\n  { id: text() },\n)\n`
const check = (texts, exceptions = []) =>
  tableNameErrors({ files: Object.keys(texts), read: (path) => texts[path], exceptions })

test('a table named in the singular passes, also with a word that only ends in "s"', () => {
  const names = [
    'core_view',
    'core_view_last',
    'core_staff',
    'core_member_access',
    'core_company_contact',
    'core_invitation',
    'core_invitation_staff',
    'core_audit_event_support',
    'core_company_address',
    'core_import_status',
    'ganado_lab_analysis',
    'ganado_census',
    'ganado_species',
    'core_email_alias',
  ]

  assert.deepEqual(check({ [GLOBAL]: names.map(table).join('\n') }), [])
})

test('a plural in any word of the name fails, with its file and the word', () => {
  for (const [name, word] of [
    ['core_invitations', 'invitations'],
    ['core_members_access', 'members'],
    ['core_member_accesses', 'accesses'],
    ['core_company_statuses', 'statuses'],
    ['core_menus', 'menus'],
    ['core_people', 'people'],
  ]) {
    const errors = check({ [GLOBAL]: table(name) })

    assert.equal(errors.length, 1, name)
    assert.ok(errors[0].startsWith(`${GLOBAL}: table "${name}"`), errors[0])
    assert.ok(errors[0].includes(`"${word}"`), errors[0])
  }
})

test('every module is read, wherever its table is and however the call is written, tests aside', () => {
  const texts = {
    'modules/ganado/src/server/db/schema/shard.d1.ts': "sqliteTable('ganado_animals', {})",
    [`${SCHEMA}/shard.d1.ts`]: 'sqliteTable("core_groups", {})\nsqliteTable(`core_teams`, {})',
    'modules/ganado/src/server/tables.ts': "sqliteTable('ganado_lots', {})",
    [`${SCHEMA}/shard.d1.int.test.ts`]: "sqliteTable('list_items', {})",
    'packages/server/src/db/d1-list-sql/x.ts': "sqliteTable('list_items', {})",
  }

  assert.equal(check(texts).length, 4)
})

test('a call through an alias of sqliteTable is read', () => {
  const text = `import { sqliteTable as defineTable, text } from 'drizzle-orm/sqlite-core'
export const invitations = defineTable('core_invitations', { id: text() })`

  assert.equal(check({ [GLOBAL]: text }).length, 1)
})

test('a call through the namespace of its import is read', () => {
  assert.equal(check({ [GLOBAL]: "s.sqliteTable('core_invitations', {})" }).length, 1)
})

test('a name that is not a plain string fails: it cannot be checked', () => {
  for (const name of [`\`core_user_\${part}\``, 'NAME', "'core_things' as const"]) {
    const errors = check({ [GLOBAL]: `sqliteTable(${name}, {})` })

    assert.equal(errors.length, 1, name)
    assert.match(errors[0], /plain string/)
  }
})

test('a comment or a string that names a table is not a table', () => {
  const rest = `// sqliteTable('core_things', {})
/* sqliteTable('core_things', {}) */
const example = "sqliteTable('core_things', {})"`
  const texts = { [GLOBAL]: `${table('core_user')}${rest}` }

  assert.deepEqual(check(texts), [])

  const errors = check(texts, ['core_things'])
  assert.equal(errors.length, 1)
  assert.match(errors[0], /"core_things" is no longer in the schema/)
})

test('a listed table may stay plural until it is renamed; then it leaves the list', () => {
  const texts = { [GLOBAL]: table('core_things') }

  assert.deepEqual(check(texts, ['core_things']), [])

  const errors = check(texts, ['core_things', 'core_widgets'])
  assert.equal(errors.length, 1)
  assert.match(errors[0], /"core_widgets".*remove it from PLURAL_TABLES/)
})

test('the repo passes today with its list, which never grows, and fails with a new plural table', () => {
  const files = readdirSync(`${ROOT}${SCHEMA}`).map((name) => `${SCHEMA}/${name}`)
  const read = (path) => readFileSync(`${ROOT}${path}`, 'utf8')
  const added = `${SCHEMA}/new.d1.ts`

  assert.ok(PLURAL_TABLES.length <= 2)
  assert.deepEqual(tableNameErrors({ files, read, exceptions: PLURAL_TABLES }), [])
  assert.equal(
    tableNameErrors({
      files: [...files, added],
      read: (path) => (path === added ? table('core_invitations') : read(path)),
      exceptions: PLURAL_TABLES,
    }).length,
    1,
  )
})

test('the conventions check runs the rule and takes the list', () => {
  const run = (pluralTables) =>
    conventionErrors({
      files: [GLOBAL],
      read: () => table('core_things'),
      domains: [],
      pluralTables,
    }).filter((error) => error.includes('core_'))

  assert.equal(run([]).length, 1)
  assert.deepEqual(run(['core_things']), [])
  assert.equal(run(['core_things', 'core_widgets']).length, 1)
})
