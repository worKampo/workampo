import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, it } from 'vitest'

// Ticket #335: what the database itself keeps true of worKampo's team (ADR-0088).

const AT = '2027-01-02T00:00:00.000Z'

const insert = ({
  role,
  email = `${crypto.randomUUID()}@example.com`,
}: {
  role: string
  email?: string | null
}) =>
  env.DB_GLOBAL.prepare(
    'INSERT INTO core_staff (id, pending_email, role, created_at, updated_at) VALUES (?, ?, ?, ?, ?) RETURNING id',
  )
    .bind(crypto.randomUUID(), email, role, AT, AT)
    .first<{ id: string }>()

beforeEach(async () => {
  await env.DB_GLOBAL.prepare('DELETE FROM core_staff').run()
})

describe('core_staff', () => {
  it('takes many Administrators and Support people, and only one Owner', async () => {
    for (const role of ['admin', 'admin', 'support', 'support', 'owner']) await insert({ role })

    await expect(insert({ role: 'owner' })).rejects.toThrow(/UNIQUE/)
  })

  it('takes no other role, and nobody without an account nor an email to wait for', async () => {
    await expect(insert({ role: 'viewer' })).rejects.toThrow(/CHECK/)
    await expect(insert({ role: 'support', email: null })).rejects.toThrow(/CHECK/)
  })

  it('takes the sessions along with whoever leaves the team', async () => {
    const member = await insert({ role: 'support' })
    await env.DB_GLOBAL.prepare(
      'INSERT INTO core_staff_session (id, staff_id, token_hash, created_at, expires_at) VALUES (?, ?, ?, ?, ?)',
    )
      .bind(crypto.randomUUID(), member?.id, 'hash', AT, AT)
      .run()

    await env.DB_GLOBAL.prepare('DELETE FROM core_staff WHERE id = ?').bind(member?.id).run()

    const left = await env.DB_GLOBAL.prepare('SELECT COUNT(*) AS n FROM core_staff_session').first<{
      n: number
    }>()
    expect(left?.n).toBe(0)
  })
})
