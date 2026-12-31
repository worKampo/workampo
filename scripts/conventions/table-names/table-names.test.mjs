import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { conventionErrors } from '../conventions.mjs'
import { tableNameErrors } from './table-names.mjs'

const ROOT = fileURLToPath(new URL('../../..', import.meta.url))
const SCHEMA = 'modules/_core/src/server/db/schema'
const GLOBAL = `${SCHEMA}/global.d1.ts`

const table = (name) => `export const t = sqliteTable(\n  '${name}',\n  { id: text() },\n)\n`
const check = (texts) => tableNameErrors({ files: Object.keys(texts), read: (path) => texts[path] })
const withCheck = (call) =>
  `sqliteTable('core_member_access', { id: text() }, (table) => [index('i').on(table.id), ${call}])`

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
})

test('a CHECK that starts with the name of its table passes', () => {
  assert.deepEqual(
    check({ [GLOBAL]: withCheck("check('core_member_access_role_key', sql`x`)") }),
    [],
  )
})

test('a CHECK named after another table, or with only the name of its own, fails with its file', () => {
  for (const name of ['assignments_role_key', 'core_member_role_key', 'core_member_access']) {
    const errors = check({ [GLOBAL]: withCheck(`check('${name}', sql\`x\`)`) })

    assert.equal(errors.length, 1, name)
    assert.ok(errors[0].startsWith(`${GLOBAL}: the CHECK "${name}"`), errors[0])
    assert.match(errors[0], /"core_member_access_<column>"/)
  }
})

test('a CHECK is read through an alias or a namespace, and its name must be a plain string', () => {
  const alias = `import { check as rule } from 'drizzle-orm/sqlite-core'\n${withCheck("rule('role_key', x)")}`

  assert.equal(check({ [GLOBAL]: alias }).length, 1)
  assert.equal(check({ [GLOBAL]: withCheck("s.check('role_key', x)") }).length, 1)
  assert.match(check({ [GLOBAL]: withCheck('check(NAME, x)') })[0], /plain string/)
})

test('each CHECK is held to its own table, with several in one file', () => {
  const text = `${withCheck("check('core_member_access_role_key', x)")}
sqliteTable('core_role', {}, () => [check('core_member_access_key', x)])`
  const errors = check({ [GLOBAL]: text })

  assert.equal(errors.length, 1)
  assert.match(errors[0], /"core_role_<column>"/)
})

test('the repo passes today, and fails with a new plural table', () => {
  const files = readdirSync(`${ROOT}${SCHEMA}`).map((name) => `${SCHEMA}/${name}`)
  const read = (path) => readFileSync(`${ROOT}${path}`, 'utf8')
  const added = `${SCHEMA}/new.d1.ts`

  assert.deepEqual(tableNameErrors({ files, read }), [])
  assert.equal(
    tableNameErrors({
      files: [...files, added],
      read: (path) => (path === added ? table('core_invitations') : read(path)),
    }).length,
    1,
  )
})

test('the conventions check runs the rule', () => {
  const errors = conventionErrors({
    files: [GLOBAL],
    read: () => table('core_things'),
    domains: [],
  }).filter((error) => error.includes('core_'))

  assert.equal(errors.length, 1)
})
