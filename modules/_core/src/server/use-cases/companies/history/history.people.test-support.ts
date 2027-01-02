import { env } from 'cloudflare:workers'
import { expect } from 'vitest'
import { newSession } from '../creation/create-company/create-company.test-support'
import type { Company, Person } from '../units/units.test-support'

// Ticket #595: people who leave the company or delete their account, and the support staff, as rows: no route does
// any of it yet.

const run = async (db: typeof env.DB_GLOBAL, { sql, values }: { sql: string; values: unknown[] }) =>
  (
    await db
      .prepare(sql)
      .bind(...values)
      .run()
  ).meta.changes

export async function nameAccount(userId: string, name: string) {
  const sql = 'UPDATE core_user SET name = ? WHERE id = ?'
  expect(await run(env.DB_GLOBAL, { sql, values: [name, userId] })).toBe(1)
}

export async function emailOf(userId: string) {
  const row = await env.DB_GLOBAL.prepare('SELECT email FROM core_user WHERE id = ?')
    .bind(userId)
    .first<{ email: string }>()
  if (!row) throw new Error(`no account ${userId}`)

  return row.email
}

// What removing a member leaves (#594): no accesses, no row in the shard and no membership.
export async function leave(company: Company, { memberId }: Person) {
  const values = [memberId, company.id]
  await run(env.DB_SHARD_1, {
    sql: 'DELETE FROM core_member_access WHERE member_id = ? AND tenant_id = ?',
    values,
  })
  for (const { db, table } of [
    { db: env.DB_SHARD_1, table: 'core_member' },
    { db: env.DB_GLOBAL, table: 'core_user_membership' },
  ])
    expect(
      await run(db, { sql: `DELETE FROM ${table} WHERE id = ? AND tenant_id = ?`, values }),
    ).toBe(1)
}

export async function deleteAccount({ userId }: { userId: string }) {
  for (const table of ['core_user_session', 'core_user_identity', 'core_user_sign_in_attempt'])
    await run(env.DB_GLOBAL, { sql: `DELETE FROM ${table} WHERE user_id = ?`, values: [userId] })
  const sql = 'DELETE FROM core_user WHERE id = ?'
  expect(await run(env.DB_GLOBAL, { sql, values: [userId] })).toBe(1)
}

// Someone of the platform team, with an account of their own and no access in any company.
export async function supportPerson() {
  const { userId } = await newSession()
  await nameAccount(userId, 'Nora Soporte')

  return { userId, name: 'Nora Soporte', email: await emailOf(userId) }
}
