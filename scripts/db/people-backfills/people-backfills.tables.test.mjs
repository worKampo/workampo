import assert from 'node:assert/strict'
import { test } from 'node:test'
import { AT, emptyDatabase, migrate, rows } from './people-backfills.test-support.mjs'

// Tickets #765, #655, #762, #766 and #764, E1: the plural tables take a singular name and keep their rows,
// their indexes and their foreign keys. `lastBefore` is the last migration before the renames of each case.

const CASES = [
  {
    title: 'the people in DB_GLOBAL (#765)',
    folder: 'global.d1',
    lastBefore: 31,
    renames: {
      core_users: 'core_user',
      core_identities: 'core_user_identity',
      core_sessions: 'core_user_session',
      core_memberships: 'core_user_membership',
    },
    fill: `
      INSERT INTO core_users (id, email, name, alt_key, created_at, updated_at) VALUES
        ('u1', 'ana@example.com', 'Ana', 'BKR-4827', '${AT}', '${AT}'),
        ('u2', 'bea@example.com', NULL, NULL, '${AT}', '${AT}');
      INSERT INTO core_identities (provider, subject, user_id, created_at) VALUES ('workos', 's1', 'u1', '${AT}');
      INSERT INTO core_sessions (id, user_id, token_hash, created_at, expires_at) VALUES ('t1', 'u1', 'hash', '${AT}', '${AT}');
      INSERT INTO core_companies (id, slug, name, shard_id, status, created_at, updated_at, updated_by) VALUES
        ('c1', 'northwind', 'Northwind', 'shard-1', 'active', '${AT}', '${AT}', 'u1');
      INSERT INTO core_company_contacts (tenant_id, topic, user_id, created_at) VALUES ('c1', 'main', 'u1', '${AT}');
      INSERT INTO core_memberships (id, tenant_id, user_id, status, main_role, created_at, updated_at, updated_by) VALUES
        ('m1', 'c1', 'u1', 'active', 'owner', '${AT}', '${AT}', 'u1');`,
  },
  {
    // The roles, their permissions and shard 1 already have rows: their data migrations wrote them.
    title: 'the companies and the loose tables in DB_GLOBAL (#655)',
    folder: 'global.d1',
    lastBefore: 35,
    renames: {
      core_shards: 'core_shard',
      core_companies: 'core_company',
      core_company_contacts: 'core_company_contact',
      core_company_creation_requests: 'core_company_creation_request',
      core_roles: 'core_role',
      core_role_permissions: 'core_role_permission',
      core_rate_limit_counters: 'core_rate_limit_counter',
      core_dead_letters: 'core_dead_letter',
    },
    fill: `
      INSERT INTO core_user (id, email, name, created_at, updated_at) VALUES ('u1', 'ana@example.com', 'Ana', '${AT}', '${AT}');
      INSERT INTO core_companies (id, slug, name, shard_id, status, alt_key, created_at, updated_at, updated_by) VALUES
        ('c1', 'northwind', 'Northwind', 'shard-1', 'active', 'BKR-4827', '${AT}', '${AT}', 'u1'),
        ('c2', 'sol-bakery', 'Sol Bakery', 'shard-1', 'trialing', NULL, '${AT}', '${AT}', 'u1');
      INSERT INTO core_company_contacts (tenant_id, topic, user_id, created_at) VALUES ('c1', 'main', 'u1', '${AT}');
      INSERT INTO core_company_creation_requests (user_id, idempotency_key, body_hash, default_language, tenant_id, created_at) VALUES
        ('u1', 'k1', 'hash', 'es', 'c1', '${AT}');
      INSERT INTO core_user_membership (id, tenant_id, user_id, status, main_role, created_at, updated_at, updated_by) VALUES
        ('m1', 'c1', 'u1', 'active', 'owner', '${AT}', '${AT}', 'u1');
      INSERT INTO core_rate_limit_counters (key, window_started_at, count, expires_at) VALUES ('k', '${AT}', 3, '${AT}');
      INSERT INTO core_dead_letters (id, queue, body, attempts, created_at) VALUES ('d1', 'copies', '{}', 4, '${AT}');`,
  },
  {
    title: 'the configuration of each company in its shard (#655)',
    folder: 'shard.d1',
    lastBefore: 18,
    renames: { core_company_profiles: 'core_company_config' },
    fill: `
      INSERT INTO core_company_profiles (tenant_id, default_language, created_at, updated_at, updated_by) VALUES
        ('c1', 'es', '${AT}', '${AT}', 'u1'),
        ('c2', 'ca', '${AT}', '${AT}', 'u1');`,
  },
  {
    // An access and an invitation point to a unit, and a unit to the one above it.
    title: 'the units of each company in its shard (#762)',
    folder: 'shard.d1',
    lastBefore: 19,
    renames: { core_units: 'core_unit' },
    fill: `
      INSERT INTO core_units (id, tenant_id, parent_id, name, name_key, kind, path, alt_key, is_active, created_at, updated_at, updated_by) VALUES
        ('c1', 'c1', NULL, 'Northwind', NULL, 'company', 'c1/', NULL, 1, '${AT}', '${AT}', 'u1'),
        ('n1', 'c1', 'c1', 'Norte', 'norte', 'site', 'c1/n1/', 'BKR-4827', 0, '${AT}', '${AT}', 'u1');
      INSERT INTO core_assignments (id, tenant_id, member_id, role_key, unit_id, created_at) VALUES ('a1', 'c1', 'm1', 'admin', 'n1', '${AT}');
      INSERT INTO core_invitation (id, tenant_id, alt_key, email, status, invited_by_user_id, expires_at, idempotency_key, body_hash, created_at, updated_at, updated_by) VALUES
        ('i1', 'c1', 'BKR-4828', 'bea@example.com', 'pending', 'u1', '${AT}', 'k1', 'hash', '${AT}', '${AT}', 'u1');
      INSERT INTO core_invitation_access (id, tenant_id, invitation_id, role_key, unit_id, created_at) VALUES ('x1', 'c1', 'i1', 'viewer', 'n1', '${AT}');`,
  },
  {
    title: 'what support does in a company, in DB_GLOBAL (#766)',
    folder: 'global.d1',
    lastBefore: 43,
    renames: { core_audit_events: 'core_audit_event_support' },
    fill: `
      INSERT INTO core_audit_events (id, tenant_id, actor_id, action, target_type, target_id, reason, request_id, created_at) VALUES
        ('e2', 'c1', 'u9', 'core.support.entered', 'company', 'c1', 'BKR-4827', 'r1', '${AT}'),
        ('e1', 'c1', 'u9', 'core.support.left', 'company', 'c1', NULL, 'r1', '${AT}');`,
  },
  {
    // The second entry undoes the first: the order of the rows says which one is the last change.
    title: 'the history of each company in its shard (#766)',
    folder: 'shard.d1',
    lastBefore: 20,
    renames: {
      core_audit_events: 'core_audit_event',
      core_audit_event_units: 'core_audit_event_unit',
    },
    fill: `
      INSERT INTO core_audit_events (id, tenant_id, actor_id, action, target_type, target_id, changes, request_id, created_at, undoes_id) VALUES
        ('e2', 'c1', 'u1', 'core.units.renamed', 'unit', 'n1', '[{"field":"name"}]', 'r1', '${AT}', NULL),
        ('e1', 'c1', 'u1', 'core.units.renamed', 'unit', 'n1', '[]', 'r2', '${AT}', 'e2');
      INSERT INTO core_audit_event_units (event_id, tenant_id, unit_id, unit_name, is_direct, created_at, unit_path) VALUES
        ('e2', 'c1', 'n1', 'Norte', 1, '${AT}', 'c1/n1/'),
        ('e2', 'c1', 'c1', NULL, 0, '${AT}', NULL);`,
  },
  {
    title: 'the members of each company and their accesses in its shard (#764)',
    folder: 'shard.d1',
    lastBefore: 22,
    renames: { core_members: 'core_member', core_assignments: 'core_member_access' },
    fill: `
      INSERT INTO core_unit (id, tenant_id, parent_id, name, name_key, kind, path, alt_key, is_active, created_at, updated_at, updated_by) VALUES
        ('c1', 'c1', NULL, 'Northwind', NULL, 'company', 'c1/', NULL, 1, '${AT}', '${AT}', 'u1'),
        ('n1', 'c1', 'c1', 'Norte', 'norte', 'site', 'c1/n1/', 'BKR-4827', 1, '${AT}', '${AT}', 'u1');
      INSERT INTO core_assignments (id, tenant_id, member_id, role_key, unit_id, created_at) VALUES
        ('a2', 'c1', 'm1', 'owner', 'c1', '${AT}'),
        ('a1', 'c1', 'm2', 'viewer', 'n1', '${AT}');
      INSERT INTO core_members (id, tenant_id, user_id, status, name, email, avatar_key, alt_key, copied_at, created_at, updated_at, updated_by) VALUES
        ('m2', 'c1', 'u2', 'leaving', NULL, 'bea@example.com', NULL, NULL, '${AT}', '${AT}', '${AT}', 'u1'),
        ('m1', 'c1', 'u1', 'active', 'Ana', 'ana@example.com', 'a.webp', 'BKR-4827', '${AT}', '${AT}', '${AT}', 'u1');`,
  },
]

const contents = (db, tables) =>
  tables.map((table) => rows(db, `SELECT * FROM ${table} ORDER BY rowid`))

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

for (const { title, folder, lastBefore, renames, fill } of CASES)
  test(`E1 the renamed tables keep their rows, their indexes and their foreign keys: ${title}`, () => {
    const old = Object.keys(renames)
    const renamed = (text) => text.replace(new RegExp(old.join('|'), 'g'), (name) => renames[name])
    const db = emptyDatabase()
    migrate(db, { folder, upTo: lastBefore })
    db.exec(fill)
    const before = { rows: contents(db, old), indexes: indexes(db), keys: foreignKeys(db) }
    for (const [n, table] of before.rows.entries()) assert.ok(table.length > 0, old[n])

    migrate(db, { folder, after: lastBefore, upTo: lastBefore + old.length })

    assert.deepEqual(contents(db, Object.values(renames)), before.rows)
    assert.deepEqual(indexes(db), before.indexes.map(renamed).sort())
    assert.deepEqual(foreignKeys(db), before.keys.map(renamed).sort())
    assert.deepEqual(rows(db, 'PRAGMA foreign_key_check'), [])
    const tables = rows(db, "SELECT name FROM sqlite_master WHERE type = 'table'")
    assert.ok(!tables.some(({ name }) => old.includes(name)))
  })
