import { env, exports } from 'cloudflare:workers'
import { parsedEnv } from '@workampo/server/env/env'
import { toProblem } from '@workampo/server/http/problem-json'
import { newEmail } from '@workampo/server/testing/api-requests'
import { Hono } from 'hono'
import { describe, expect, it } from 'vitest'
import { me, sessionToken, signIn } from '../access/access.test-support'
import { requireSession, type SessionVariables } from '../access/require-session.middleware'
import { type Bindings, type ParsedEnv, parseCoreEnv } from '../env'
import { requireMember } from './require-member.middleware'

// Ticket #455, E8 (ADR-0095 point 9): entering a company reads the index (`core_user_membership`, DB_GLOBAL)
// to find it, then the member in its shard (`core_members`), whose status is the source of truth. Any
// miss is the one 404 of a company that does not exist. The legacy global `core_members` is read by
// nothing.

const ORIGIN = 'https://app.test'

type Company = { id: string; slug: string; name: string }
type Variables = SessionVariables & { env: ParsedEnv; company: unknown }

function probeApp() {
  return new Hono<{ Bindings: Bindings; Variables: Variables }>()
    .use(parsedEnv(parseCoreEnv))
    .use(requireSession)
    .use('/api/t/:slug/*', requireMember)
    .get('/api/t/:slug/probe', (c) => c.json(c.var.company))
    .onError((error) => {
      const problem = toProblem(error)
      if (!problem) throw error

      return problem
    })
}

const probe = (slug: string, token: string) =>
  probeApp().request(
    `${ORIGIN}/api/t/${slug}/probe`,
    { headers: { Cookie: `__Host-session=${token}` } },
    env,
  )

async function newSession() {
  const token = sessionToken(await signIn({ email: newEmail() }))
  const { id } = await (await me(token)).json<{ id: string }>()

  return { token, userId: id }
}

async function createCompany(token: string) {
  const response = await exports.default.fetch(`${ORIGIN}/api/companies`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: `__Host-session=${token}`,
      'Idempotency-Key': crypto.randomUUID(),
    },
    body: JSON.stringify({
      name: 'Northwind Logistics',
      slug: `northwind-${crypto.randomUUID().slice(0, 8)}`,
      defaultLanguage: 'es',
      userName: 'Ana',
    }),
  })
  expect(response.status).toBe(201)

  return response.json<Company>()
}

type Where = { company: Company; userId: string }

const setShardStatus = ({ company, userId }: Where, status: string) =>
  env.DB_SHARD_1.prepare('UPDATE core_members SET status = ? WHERE tenant_id = ? AND user_id = ?')
    .bind(status, company.id, userId)
    .run()

const setIndexStatus = ({ company, userId }: Where, status: string) =>
  env.DB_GLOBAL.prepare(
    'UPDATE core_user_membership SET status = ? WHERE tenant_id = ? AND user_id = ?',
  )
    .bind(status, company.id, userId)
    .run()

const setLegacyStatus = ({ company, userId }: Where, status: string) =>
  env.DB_GLOBAL.prepare('UPDATE core_members SET status = ? WHERE tenant_id = ? AND user_id = ?')
    .bind(status, company.id, userId)
    .run()

const deleteIndexRow = ({ company, userId }: Where) =>
  env.DB_GLOBAL.prepare('DELETE FROM core_user_membership WHERE tenant_id = ? AND user_id = ?')
    .bind(company.id, userId)
    .run()

const deleteShardMember = ({ company, userId }: Where) =>
  env.DB_SHARD_1.prepare('DELETE FROM core_members WHERE tenant_id = ? AND user_id = ?')
    .bind(company.id, userId)
    .run()

// The shard batch never landed: the root, the member, the access and the profile are all lost.
const loseShardPart = (company: Company) =>
  env.DB_SHARD_1.batch(
    ['core_assignments', 'core_company_profiles', 'core_members', 'core_units'].map((table) =>
      env.DB_SHARD_1.prepare(`DELETE FROM ${table} WHERE tenant_id = ?`).bind(company.id),
    ),
  )

const shardRows = (company: Company) =>
  env.DB_SHARD_1.prepare(
    'SELECT (SELECT COUNT(*) FROM core_units WHERE tenant_id = ?1) AS units, (SELECT COUNT(*) FROM core_members WHERE tenant_id = ?1) AS members, (SELECT COUNT(*) FROM core_assignments WHERE tenant_id = ?1) AS assignments, (SELECT COUNT(*) FROM core_company_profiles WHERE tenant_id = ?1) AS profiles',
  )
    .bind(company.id)
    .first()

// Status, body and every header: what tells one 404 from another.
async function snapshot(response: Response) {
  return { status: response.status, headers: [...response.headers], body: await response.text() }
}

// A company of Ana's with her index row and shard member as created, and the 404 of a missing company.
async function anaWithCompany() {
  const ana = await newSession()
  const company = await createCompany(ana.token)
  const missing = await snapshot(await probe('missing-company', ana.token))
  expect(missing.status).toBe(404)
  expect(JSON.parse(missing.body)).toMatchObject({ code: 'companies.not_found' })

  return { ana, company, where: { company, userId: ana.userId }, missing }
}

describe('requireMember on the index and the shard member', () => {
  it('@id:companies-455-3 a suspended or leaving shard member gets the 404 of a missing company, though the index says active', async () => {
    for (const status of ['suspended', 'leaving']) {
      const { ana, company, where, missing } = await anaWithCompany()
      await setShardStatus(where, status)

      const answer = await snapshot(await probe(company.slug, ana.token))

      expect(answer, status).toEqual(missing)
      expect(
        await env.DB_GLOBAL.prepare(
          'SELECT status FROM core_user_membership WHERE tenant_id = ? AND user_id = ?',
        )
          .bind(company.id, ana.userId)
          .first(),
      ).toEqual({ status: 'active' })
    }
  })

  it('@id:companies-455-3 without an index row the shard member alone does not open the company', async () => {
    const { ana, company, where, missing } = await anaWithCompany()
    await deleteIndexRow(where)

    expect(await snapshot(await probe(company.slug, ana.token))).toEqual(missing)
  })

  it('@id:companies-455-3 without a shard member the index row alone does not open the company', async () => {
    const { ana, company, where, missing } = await anaWithCompany()
    await deleteShardMember(where)

    expect(await snapshot(await probe(company.slug, ana.token))).toEqual(missing)
  })

  it('@id:companies-455-3 an index row that is not active discards before the shard', async () => {
    const { ana, company, where, missing } = await anaWithCompany()
    await setIndexStatus(where, 'suspended')

    expect(await snapshot(await probe(company.slug, ana.token))).toEqual(missing)
  })

  it('@id:companies-455-3 the legacy global member is read by nothing: suspended there, I still enter', async () => {
    const { ana, company, where } = await anaWithCompany()
    await setLegacyStatus(where, 'suspended')

    const response = await probe(company.slug, ana.token)

    expect(response.status).toBe(200)
    const index = await env.DB_GLOBAL.prepare(
      'SELECT id FROM core_user_membership WHERE tenant_id = ? AND user_id = ?',
    )
      .bind(company.id, ana.userId)
      .first<{ id: string }>()
    expect(await response.json()).toMatchObject({ tenantId: company.id, memberId: index?.id })
  })

  it('@id:companies-161-1 a company whose shard part was lost, member included, is completed for its creator and opens', async () => {
    const { ana, company } = await anaWithCompany()
    const index = await env.DB_GLOBAL.prepare(
      'SELECT id FROM core_user_membership WHERE tenant_id = ? AND user_id = ?',
    )
      .bind(company.id, ana.userId)
      .first<{ id: string }>()
    await loseShardPart(company)

    const response = await probe(company.slug, ana.token)

    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ tenantId: company.id, memberId: index?.id })
    expect(await shardRows(company)).toEqual({ units: 1, members: 1, assignments: 1, profiles: 1 })
  })

  it('@id:companies-161-1 someone active in the index who is not the creator gets the 404 and completes nothing', async () => {
    const { company } = await anaWithCompany()
    const bea = await newSession()
    const at = '2026-12-19T00:00:00.000Z'
    await env.DB_GLOBAL.prepare(
      "INSERT INTO core_user_membership (id, tenant_id, user_id, status, main_role, created_at, updated_at, updated_by) VALUES (?, ?, ?, 'active', NULL, ?, ?, ?)",
    )
      .bind(crypto.randomUUID(), company.id, bea.userId, at, at, bea.userId)
      .run()
    await loseShardPart(company)
    const missing = await snapshot(await probe('missing-company', bea.token))

    expect(await snapshot(await probe(company.slug, bea.token))).toEqual(missing)
    expect(await shardRows(company)).toEqual({ units: 0, members: 0, assignments: 0, profiles: 0 })
  })

  it('@id:companies-455-3 an active shard member enters with two reads of the shard, the member and one assignment on a unit that is on: the root is checked only for the creator path', async () => {
    const { ana, company } = await anaWithCompany()
    const read: string[] = []
    const shard = env.DB_SHARD_1
    // The member and its accesses are one batch (#591): the binding's own methods run on the binding itself.
    const recording = new Proxy(shard, {
      get: (target, key) => {
        if (key === 'prepare')
          return (sql: string) => {
            read.push(sql)
            return target.prepare(sql)
          }
        const value = Reflect.get(target, key, target)
        return typeof value === 'function' ? value.bind(target) : value
      },
    })

    const response = await probeApp().request(
      `${ORIGIN}/api/t/${company.slug}/probe`,
      { headers: { Cookie: `__Host-session=${ana.token}` } },
      { ...env, DB_SHARD_1: recording },
    )

    expect(response.status).toBe(200)
    expect(read).toHaveLength(2)
    expect(read[0]).toMatch(/core_members/)
    expect(read[1]).toMatch(/core_assignments/)
  })

  it('@id:companies-455-3 a shard member of mine in another company does not open it without my index row there', async () => {
    const { ana } = await anaWithCompany()
    const bea = await newSession()
    const foreign = await createCompany(bea.token)
    const missing = await snapshot(await probe('missing-company', ana.token))
    const memberId = crypto.randomUUID()
    const at = '2026-12-19T00:00:00.000Z'
    // Ana's member written straight into Bea's company in the shard, with no index row.
    await env.DB_SHARD_1.prepare(
      "INSERT INTO core_members (id, tenant_id, user_id, status, name, email, avatar_key, alt_key, copied_at, created_at, updated_at, updated_by) VALUES (?, ?, ?, 'active', 'Ana', ?, NULL, NULL, ?, ?, ?, ?)",
    )
      .bind(memberId, foreign.id, ana.userId, newEmail(), at, at, at, ana.userId)
      .run()

    expect(await snapshot(await probe(foreign.slug, ana.token))).toEqual(missing)
  })
})
