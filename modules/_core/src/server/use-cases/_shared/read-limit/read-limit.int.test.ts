import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, it } from 'vitest'
import { coreLimits } from '#module'
import { newSession } from '../../companies/creation/create-company/create-company.test-support'
import { ownCompany } from '../../companies/units/units.test-support'
import { readLimit, readPersonLimits } from './read-limit'
import { changeLimitTo } from './read-limit.test-support'

// Ticket #827: the figure in the code, and what was changed of it in DB_GLOBAL (ADR-0109).

const views = coreLimits['core.max-views']
const places = coreLimits['core.max-places']
const owned = coreLimits['core.max-owned']

beforeEach(async () => {
  await env.DB_GLOBAL.prepare('DELETE FROM core_platform_setting').run()
})

describe('the limit that applies', () => {
  it('@id:companies-827-5 a company has its own, and the others the general one', async () => {
    const { company } = await ownCompany()
    const other = await ownCompany()
    await changeLimitTo(3, { key: places.key })
    await changeLimitTo(5, { key: places.key, tenantId: company.id })

    expect(await readLimit(env, { setting: places, tenantId: company.id })).toBe(5)
    expect(await readLimit(env, { setting: places, tenantId: other.company.id })).toBe(3)
  })

  it('a person has their own in one company, and only there', async () => {
    const { owner, company } = await ownCompany()
    const other = await ownCompany()
    const { userId } = owner
    await changeLimitTo(30, { key: views.key, tenantId: company.id })
    await changeLimitTo(null, { key: views.key, tenantId: company.id, userId })

    const limitIn = (tenantId: string, who = userId) =>
      readLimit(env, { setting: views, tenantId, userId: who })

    expect(await limitIn(company.id)).toBeNull()
    expect(await limitIn(company.id, other.owner.userId)).toBe(30)
    expect(await limitIn(other.company.id)).toBe(views.start)
  })

  it('of several people, each has theirs', async () => {
    const ana = await newSession()
    const bea = await newSession()
    await changeLimitTo(1, { key: owned.key, userId: ana.userId })

    const limitOf = await readPersonLimits(env, {
      setting: owned,
      userIds: [ana.userId, bea.userId],
    })

    expect(limitOf(ana.userId)).toBe(1)
    expect(limitOf(bea.userId)).toBe(owned.start)
  })

  it('there is one change of each for whom it is', async () => {
    await changeLimitTo(3, { key: places.key })

    await expect(
      env.DB_GLOBAL.prepare(
        "INSERT INTO core_platform_setting (id, key, value, created_at, updated_at, updated_by) VALUES ('two', ?, '4', '', '', '')",
      )
        .bind(places.key)
        .run(),
    ).rejects.toThrow(/UNIQUE/)
  })

  it('a company that is deleted takes its own with it', async () => {
    const { userId } = await newSession()
    const tenantId = crypto.randomUUID()
    await env.DB_GLOBAL.prepare(
      "INSERT INTO core_company (id, slug, name, status, shard_id, created_at, updated_at, updated_by) VALUES (?, ?, 'Contoso', 'deleting', 'shard-1', '', '', ?)",
    )
      .bind(tenantId, `contoso-${tenantId.slice(0, 8)}`, userId)
      .run()
    await changeLimitTo(5, { key: places.key, tenantId })
    await changeLimitTo(9, { key: views.key, tenantId, userId })
    await changeLimitTo(3, { key: places.key })

    await env.DB_GLOBAL.prepare('DELETE FROM core_company WHERE id = ?').bind(tenantId).run()

    const { results } = await env.DB_GLOBAL.prepare('SELECT value FROM core_platform_setting').all()
    expect(results).toEqual([{ value: '3' }])
  })
})
