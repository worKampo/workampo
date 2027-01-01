import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { companyToday } from './company-today'

// 00:30 of 2 March in the peninsula.
const AT = new Date('2027-03-01T23:30:00.000Z')

// A profile written as before its country and time zone were kept, and then moved to another zone.
async function company(timeZone?: string) {
  const tenantId = crypto.randomUUID()
  await env.DB_SHARD_1.prepare(
    "INSERT INTO core_company_config (tenant_id, default_language, created_at, updated_at, updated_by) VALUES (?, 'es', ?2, ?2, 'u')",
  )
    .bind(tenantId, AT.toISOString())
    .run()
  if (timeZone)
    await env.DB_SHARD_1.prepare('UPDATE core_company_config SET time_zone = ? WHERE tenant_id = ?')
      .bind(timeZone, tenantId)
      .run()

  return { tenantId, shardId: 'shard-1' }
}

describe('what day is today in a company', () => {
  it('@id:companies-809-2 its time zone decides it', async () => {
    const canary = await company('Atlantic/Canary')
    const peninsula = await company('Europe/Madrid')

    expect(await companyToday(env, { company: peninsula, at: AT })).toBe('2027-03-02')
    expect(await companyToday(env, { company: canary, at: AT })).toBe('2027-03-01')
  })

  it('@id:companies-809-3 a company from before the time zone was kept is in the one of the peninsula', async () => {
    expect(await companyToday(env, { company: await company(), at: AT })).toBe('2027-03-02')
  })
})
