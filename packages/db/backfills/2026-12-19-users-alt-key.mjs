// ticket: #455
// Gives every account without a code (`alt_key`) a free one (ADR-0095 point 6). Run it before
// 2026-12-19-members-to-shards, which copies the code into each shard.
// Run order of these five: users-alt-key, companies-alt-key, members-to-memberships, members-to-shards,
// memberships-main-role (each 2026-12-19-), one run after the other.
import { randomInt } from 'node:crypto'
import { sqlLiteral } from '../../../scripts/db/_shared/d1.mjs'

export const description = 'Give every user without a code a free one'
export const database = 'global'

// A copy of newAltKey in modules/_core/src/domain/_shared/alt-key/alt-key.ts: a backfill runs under plain Node
// and cannot import the module's domain. Same alphabet, one draw per character in order, uniform.
const ALT_KEY_CONSONANTS = 'BCDFGHJKLMNPRSTVWXYZ'
const DIGITS = '0123456789'

export function newAltKey(draw = randomInt) {
  const pick = (alphabet) => alphabet[draw(alphabet.length)] ?? ''
  const letters = [0, 1, 2].map(() => pick(ALT_KEY_CONSONANTS)).join('')
  const digits = [0, 1, 2, 3].map(() => pick(DIGITS)).join('')

  return `${letters}-${digits}`
}

// Codes tried per row. Another row may take a code between the draw and the write; three misses in a row
// at the scale of the codes (8·10⁷) mean something else is wrong.
const ATTEMPTS = 3

// The apply of a code backfill on `table`: for each row, ATTEMPTS fresh codes, all distinct within the
// batch, each written only while the row still has none and no other row holds it, so the first free one
// wins and the rest write nothing. A last statement fails the run when a row of the batch is still
// without a code: SQLite's json() rejects the text, so the command errors and backfill.mjs reports it
// (a SELECT cannot RAISE outside a trigger). The codes already written stay; a rerun fills the rest.
export function altKeyStatements(table, rows) {
  const drawn = new Set()
  const draw = () => {
    let code = newAltKey()
    while (drawn.has(code)) code = newAltKey()
    drawn.add(code)
    return sqlLiteral(code)
  }
  const attempts = rows.flatMap((row) =>
    Array.from({ length: ATTEMPTS }, () => {
      const value = draw()
      return `UPDATE ${table} SET alt_key = ${value} WHERE id = ${sqlLiteral(row.id)} AND alt_key IS NULL AND NOT EXISTS (SELECT 1 FROM ${table} WHERE alt_key = ${value})`
    }),
  )
  if (!rows.length) return attempts
  const ids = rows.map((row) => sqlLiteral(row.id)).join(', ')
  return [
    ...attempts,
    `SELECT json('no free code for ' || id) FROM ${table} WHERE id IN (${ids}) AND alt_key IS NULL`,
  ]
}

export function select(limit, after) {
  return `SELECT id FROM core_users WHERE alt_key IS NULL AND (${after} IS NULL OR id > ${after}) ORDER BY id LIMIT ${limit}`
}

export function apply(rows) {
  return altKeyStatements('core_users', rows)
}
