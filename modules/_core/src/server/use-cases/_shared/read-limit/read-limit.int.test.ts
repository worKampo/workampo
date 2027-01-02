import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, it } from 'vitest'
import { coreLimits } from '#module'
import { readLimit, readPersonLimits } from './read-limit'
import { changeLimitTo } from './read-limit.test-support'

// Ticket #827: the figure in the code, and what was changed of it in DB_GLOBAL (ADR-0109).

const views = coreLimits['core.max-views']
const places = coreLimits['core.max-places']
const owned = coreLimits['core.max-owned']

beforeEach(async () => {
  await env.DB_GLOBAL.prepare('DELETE FROM core_platform_setting').run()
})

async function newPerson() {
  const id = crypto.randomUUID()
  await env.DB_GLOBAL.prepare(
    "INSERT INTO core_user (id, email, created_at, updated_at) VALUES (?, ?, '', '')",
  )
    .bind(id, `${id}@example.com`)
    .run()

  return id
}

async function newCompany() {
  const id = crypto.randomUUID()
  await env.DB_GLOBAL.prepare(
    "INSERT INTO core_company (id, slug, name, status, shard_id, created_at, updated_at, updated_by) VALUES (?, ?, 'Contoso', 'active', 'shard-1', '', '', 'someone')",
  )
    .bind(id, `contoso-${id.slice(0, 8)}`)
    .run()

  return id
}

describe('the limit that applies', () => {
  it('@id:companies-827-5 a company has its own, and the others the general one', async () => {
    const tenantId = await newCompany()
    await changeLimitTo(3, { key: places.key })
    await changeLimitTo(5, { key: places.key, tenantId })

    expect(await readLimit(env, { setting: places, tenantId })).toBe(5)
    expect(await readLimit(env, { setting: places, tenantId: await newCompany() })).toBe(3)
  })

  it('a person has their own in one company, and only there', async () => {
    const [here, elsewhere] = [await newCompany(), await newCompany()]
    const userId = await newPerson()
    await changeLimitTo(30, { key: views.key, tenantId: here })
    await changeLimitTo(null, { key: views.key, tenantId: here, userId })

    const limitIn = (tenantId: string, who = userId) =>
      readLimit(env, { setting: views, tenantId, userId: who })

    expect(await limitIn(here)).toBeNull()
    expect(await limitIn(here, await newPerson())).toBe(30)
    expect(await limitIn(elsewhere)).toBe(views.start)
  })

  it('of several people, each has theirs', async () => {
    const [ana, bea] = [await newPerson(), await newPerson()]
    await changeLimitTo(1, { key: owned.key, userId: ana })

    const limitOf = await readPersonLimits(env, {
      setting: owned,
      userIds: [ana, bea],
    })

    expect(limitOf(ana)).toBe(1)
    expect(limitOf(bea)).toBe(owned.start)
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
    const userId = await newPerson()
    const tenantId = await newCompany()
    await changeLimitTo(5, { key: places.key, tenantId })
    await changeLimitTo(9, { key: views.key, tenantId, userId })
    await changeLimitTo(3, { key: places.key })

    await env.DB_GLOBAL.prepare('DELETE FROM core_company WHERE id = ?').bind(tenantId).run()

    const { results } = await env.DB_GLOBAL.prepare('SELECT value FROM core_platform_setting').all()
    expect(results).toEqual([{ value: '3' }])
  })
})
