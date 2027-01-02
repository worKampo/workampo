import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'
import { migrationFiles, ROOT } from '../_shared/d1.mjs'
import { parseArgs, staffOwner } from './staff-owner.mjs'

const CONFIG = JSON.stringify({
  d1_databases: [{ binding: 'DB_GLOBAL', database_name: 'global-local' }],
  env: { stg: { d1_databases: [{ binding: 'DB_GLOBAL', database_name: 'global-stg' }] } },
})
const AT = '2026-01-01T00:00:00.000Z'

// The real tables, in memory: the script's own SQL runs against the migrations.
function environment() {
  const db = new DatabaseSync(':memory:')
  for (const file of migrationFiles('global').sort())
    db.exec(readFileSync(join(ROOT, 'packages/db/migrations/global.d1', file), 'utf8'))
  const logs = []
  const calls = []
  const io = {
    env: {},
    log: (line) => logs.push(line),
    readConfig: () => CONFIG,
    wrangler: (args) => {
      calls.push(args)
      return JSON.stringify([{ results: db.prepare(args.at(-1)).all() }])
    },
  }
  const team = () =>
    db
      .prepare('SELECT role, user_id, pending_email FROM core_staff')
      .all()
      .map((row) => ({ ...row }))
  const addUser = (id, email) =>
    db
      .prepare(
        'INSERT INTO core_user (id, email, alt_key, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
      )
      .run(id, email, 'ABC-1234', AT, AT)
  return { db, io, logs, calls, team, addUser }
}

test('@id:access-335-4 creates the Owner once; the second time it does nothing and says so', () => {
  const { io, logs, team, calls } = environment()

  assert.equal(staffOwner({ env: 'stg', email: 'ana@example.com' }, io), true)
  assert.deepEqual(team(), [{ role: 'owner', user_id: null, pending_email: 'ana@example.com' }])
  assert.deepEqual(calls[0].slice(0, 6), [
    'd1',
    'execute',
    'global-stg',
    '--env',
    'stg',
    '--remote',
  ])

  assert.equal(staffOwner({ env: 'stg', email: 'eva@example.com' }, io), false)
  assert.equal(team().length, 1)
  assert.match(logs.at(-1), /ya tiene Propietario: ana@example\.com/)
})

test('@id:access-335-4 whoever has an account already is the Owner with it', () => {
  const { io, team, addUser } = environment()
  addUser('u1', 'ana@example.com')

  staffOwner({ env: 'local', email: 'ana@example.com' }, io)

  assert.deepEqual(team(), [{ role: 'owner', user_id: 'u1', pending_email: null }])
})

test('someone of the team with another role is not turned into the Owner', () => {
  const { db, io, team } = environment()
  db.prepare("INSERT INTO core_staff VALUES ('s1', NULL, 'ana@example.com', 'admin', ?, ?)").run(
    AT,
    AT,
  )

  assert.throws(() => staffOwner({ env: 'local', email: 'ana@example.com' }, io), /otro papel/)
  assert.equal(team().length, 1)
})

test('a quote in the email is text, never SQL', () => {
  const { io, team } = environment()

  staffOwner({ env: 'local', email: "o'hara@example.com" }, io)

  assert.equal(team()[0].pending_email, "o'hara@example.com")
})

test('the environment and the email are said, and the email is kept as the app does', () => {
  assert.deepEqual(parseArgs(['stg', ' Ana@Example.com ']), {
    env: 'stg',
    email: 'ana@example.com',
  })
  for (const argv of [
    [],
    ['ana@example.com'],
    ['stg'],
    ['stg', 'ana'],
    ['stg', 'ana@example.com', '--persist-to', 'x'],
    ['stg', 'ana@example.com', '--remote'],
  ])
    assert.throws(() => parseArgs(argv), /Uso:/)
})

test('never another environment than the one its variables name', () => {
  const { io, calls } = environment()

  assert.throws(
    () =>
      staffOwner(
        { env: 'stg', email: 'ana@example.com' },
        { ...io, env: { CLOUDFLARE_ENV: 'prod' } },
      ),
    /only runs against stg/,
  )
  assert.deepEqual(calls, [])
})
