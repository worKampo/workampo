import assert from 'node:assert/strict'
import { test } from 'node:test'
import { AT, emptyDatabase, migrate, rows } from './people-backfills.test-support.mjs'

// Ticket #765, E1: the four global tables of the people take a singular name and keep their rows, their
// indexes and their foreign keys. The last migration before the renames is 0031.

const LAST_BEFORE = 31
const RENAMED = {
  core_users: 'core_user',
  core_identities: 'core_user_identity',
  core_sessions: 'core_user_session',
  core_memberships: 'core_user_membership',
}
const OLD = Object.keys(RENAMED)
const NEW = Object.values(RENAMED)

const renamed = (text) => text.replace(new RegExp(OLD.join('|'), 'g'), (name) => RENAMED[name])

function databaseBefore() {
  const db = emptyDatabase()
  migrate(db, { folder: 'global.d1', upTo: LAST_BEFORE })
  db.exec(`
    INSERT INTO core_users (id, email, name, alt_key, created_at, updated_at) VALUES
      ('u1', 'ana@example.com', 'Ana', 'BKR-4827', '${AT}', '${AT}'),
      ('u2', 'bea@example.com', NULL, NULL, '${AT}', '${AT}');
    INSERT INTO core_identities (provider, subject, user_id, created_at) VALUES ('workos', 's1', 'u1', '${AT}');
    INSERT INTO core_sessions (id, user_id, token_hash, created_at, expires_at) VALUES ('t1', 'u1', 'hash', '${AT}', '${AT}');
    INSERT INTO core_companies (id, slug, name, shard_id, status, created_at, updated_at, updated_by) VALUES
      ('c1', 'northwind', 'Northwind', 'shard-1', 'active', '${AT}', '${AT}', 'u1');
    INSERT INTO core_company_contacts (tenant_id, topic, user_id, created_at) VALUES ('c1', 'main', 'u1', '${AT}');
    INSERT INTO core_memberships (id, tenant_id, user_id, status, main_role, created_at, updated_at, updated_by) VALUES
      ('m1', 'c1', 'u1', 'active', 'owner', '${AT}', '${AT}', 'u1');
  `)

  return db
}

const contents = (db, tables) =>
  tables.map((table) => rows(db, `SELECT * FROM ${table} ORDER BY created_at, rowid`))

// The indexes written by hand, with their whole SQL: name, table, columns and uniqueness.
const indexes = (db) =>
  rows(db, "SELECT sql FROM sqlite_master WHERE type = 'index' AND sql IS NOT NULL")
    .map(({ sql }) => sql)
    .sort()

const foreignKeys = (db) =>
  rows(
    db,
    `SELECT t.name AS source, k."from" AS column, k."table" AS target
     FROM sqlite_master t JOIN pragma_foreign_key_list(t.name) k WHERE t.type = 'table'`,
  )
    .map(({ source, column, target }) => `${source}.${column} -> ${target}`)
    .sort()

test('E1 the renamed tables keep their rows, their indexes and their foreign keys', () => {
  const db = databaseBefore()
  const before = { rows: contents(db, OLD), indexes: indexes(db), keys: foreignKeys(db) }

  migrate(db, { folder: 'global.d1', after: LAST_BEFORE, upTo: LAST_BEFORE + OLD.length })

  assert.deepEqual(contents(db, NEW), before.rows)
  assert.deepEqual(indexes(db), before.indexes.map(renamed).sort())
  assert.deepEqual(foreignKeys(db), before.keys.map(renamed).sort())
  assert.deepEqual(rows(db, 'PRAGMA foreign_key_check'), [])
  const tables = rows(db, "SELECT name FROM sqlite_master WHERE type = 'table'")
  assert.ok(!tables.some(({ name }) => OLD.includes(name)))
})
