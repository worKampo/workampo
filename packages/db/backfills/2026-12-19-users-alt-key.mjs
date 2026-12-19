// ticket: #455
// Gives every account without a code (`alt_key`) a free one (ADR-0095 point 6). Run it before
// 2026-12-19-members-to-shards, which copies the code into each shard.
// Run order of these five: users-alt-key, companies-alt-key, members-to-memberships, members-to-shards,
// memberships-main-role (each 2026-12-19-), one run after the other.
import { randomInt } from 'node:crypto'
import { sqlLiteral } from '../../../scripts/db/d1.mjs'

export const description = 'Give every user without a code a free one'
export const database = 'global'

// A copy of newAltKey in modules/_core/src/domain/_shared/alt-key.ts: a backfill runs under plain Node
// and cannot import the module's domain. Same alphabet, one draw per character in order, uniform.
const ALT_KEY_CONSONANTS = 'BCDFGHJKLMNPRSTVWXYZ'
const DIGITS = '0123456789'

export function newAltKey(draw = randomInt) {
  const pick = (alphabet) => alphabet[draw(alphabet.length)] ?? ''
  const letters = [0, 1, 2].map(() => pick(ALT_KEY_CONSONANTS)).join('')
  const digits = [0, 1, 2, 3].map(() => pick(DIGITS)).join('')

  return `${letters}-${digits}`
}

// The apply of a code backfill on `table`: a fresh code per row, distinct within the batch, written only
// while the row has none and no other row holds it. The rare loser keeps NULL and a rerun fills it.
export function altKeyStatements(table, rows) {
  const drawn = new Set()
  return rows.map((row) => {
    let code = newAltKey()
    while (drawn.has(code)) code = newAltKey()
    drawn.add(code)
    const value = sqlLiteral(code)
    return `UPDATE ${table} SET alt_key = ${value} WHERE id = ${sqlLiteral(row.id)} AND alt_key IS NULL AND NOT EXISTS (SELECT 1 FROM ${table} WHERE alt_key = ${value})`
  })
}

export function select(limit, after) {
  return `SELECT id FROM core_users WHERE alt_key IS NULL AND (${after} IS NULL OR id > ${after}) ORDER BY id LIMIT ${limit}`
}

export function apply(rows) {
  return altKeyStatements('core_users', rows)
}
