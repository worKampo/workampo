import assert from 'node:assert/strict'
import { test } from 'node:test'
import { criticalFiles, parseCriticalPaths } from './critical-paths.mjs'

// Ticket #501: an added migration is additive only when every statement is on the whitelist: it
// puts no new rule on a table the file does not create.

const PATHS = parseCriticalPaths(
  '## Level 1\n- `packages/db/migrations/**` `no-customers: level 2 if additive` - schema\n',
)
const FILE = 'packages/db/migrations/global.d1/0022_x.sql'

function levelOf(sql, noCustomers = true) {
  const sides = { before: null, after: sql, mode: '100644' }
  const result = criticalFiles({
    files: [FILE],
    paths: PATHS,
    contentOf: () => sides,
    noCustomers,
  })
  return result.level1.length ? 1 : 2
}

test('E3: statements that may put a rule on an existing table are level 1 in the mode', () => {
  const sqls = [
    'CREATE TABLE IF NOT EXISTS core_users (id INTEGER PRIMARY KEY, email TEXT); CREATE UNIQUE INDEX x ON core_users (name);',
    'CREATE TABLE IF NOT EXISTS notes (id TEXT PRIMARY KEY);',
    'CREATE INDEX i ON core_users (json(email));',
    'CREATE INDEX i ON core_users (email) WHERE email IS NOT NULL;',
    'CREATE INDEX i ON core_users (email COLLATE NOCASE);',
    "ALTER TABLE core_users ADD COLUMN z INTEGER CHECK (email NOT LIKE '%@other.example');",
    'ALTER TABLE core_users ADD COLUMN g TEXT GENERATED ALWAYS AS (json(email)) VIRTUAL;',
    'ALTER TABLE core_users ADD COLUMN g TEXT AS (json(email));',
    'CREATE TABLE x_new (s TEXT REFERENCES core_sessions(user_id));',
    'ALTER TABLE t ADD COLUMN u TEXT REFERENCES core_sessions(user_id);',
    'CREATE TABLE x_new (s TEXT REFERENCES core_sessions);',
  ]
  for (const sql of sqls) {
    assert.equal(levelOf(sql), 1, sql)
    assert.equal(levelOf(sql, false), 1, sql)
  }
})

test('E2: a new table with its own rules, its indexes and plain statements on others stay level 2', () => {
  const sqls = [
    [
      'CREATE TABLE `notes` (',
      '\t`id` text PRIMARY KEY NOT NULL,',
      '\t`slug` text NOT NULL,',
      '\t`company_id` text NOT NULL,',
      '\tFOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE cascade,',
      '\tCONSTRAINT "notes_slug" CHECK("notes"."slug" != \'\')',
      ');',
      '--> statement-breakpoint',
      'CREATE UNIQUE INDEX `notes_slug_unique` ON `notes` (`slug`);',
      '--> statement-breakpoint',
      'CREATE INDEX `notes_company_idx` ON `notes` (`company_id`);',
    ].join('\n'),
    'CREATE INDEX `users_email_idx` ON `users` (`email` DESC, `id`);',
    "ALTER TABLE `users` ADD `nickname` text DEFAULT 'x' NOT NULL;",
    'ALTER TABLE users ADD COLUMN company_id TEXT REFERENCES companies(id);',
    'ALTER TABLE users ADD COLUMN company_id TEXT REFERENCES "companies" ("ID");',
    'CREATE TABLE a (id TEXT PRIMARY KEY, code TEXT UNIQUE); CREATE TABLE b (a_code TEXT REFERENCES a(code));',
    'CREATE TABLE b (a_code TEXT REFERENCES a(code)); CREATE TABLE a (id TEXT, code TEXT);',
    'CREATE INDEX i ON t (a ASC, b)',
  ]
  for (const sql of sqls) assert.equal(levelOf(sql), 2, sql)
})

test('E2: the additive migrations the repo already has stay additive', () => {
  // The members table of migration 0007: a table with foreign keys to `id`, a check and indexes.
  const members = [
    '-- ticket: #90',
    'CREATE TABLE `members` (',
    '\t`id` text PRIMARY KEY NOT NULL,',
    '\t`tenant_id` text NOT NULL,',
    '\t`user_id` text NOT NULL,',
    '\t`status` text NOT NULL,',
    '\tFOREIGN KEY (`tenant_id`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action,',
    '\tFOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,',
    '\tCONSTRAINT "members_status" CHECK("members"."status" IN (\'active\', \'suspended\'))',
    ');',
    '--> statement-breakpoint',
    'CREATE UNIQUE INDEX `uq_members__tenant_id_user_id` ON `members` (`tenant_id`,`user_id`);--> statement-breakpoint',
    'CREATE INDEX `idx_members__user_id` ON `members` (`user_id`);',
  ].join('\n')
  assert.equal(levelOf(members), 2)
  assert.equal(
    levelOf(
      '-- ticket: #161\nALTER TABLE `core_company_creation_requests` ADD `default_language` text;',
    ),
    2,
  )
})
