import { env } from 'cloudflare:workers'
import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { describe, expect, it, vi } from 'vitest'
import {
  addCompanyWithRoles,
  secondShardOnTheSameDatabase,
} from './list-my-companies.roles.test-support'
import { AT, list, newSession, page, random, slugs } from './list-my-companies.test-support'

type ShardDatabase = typeof env.DB_SHARD_1

// What each shard client is asked, for the shards a test watches. Two shard rows on the one local database
// answer the same, so only this tells a read of shard B's companies through shard A's client apart. The
// clients stay real: the mock of the repo that hands them out (testing.md) only records their statements.
// The Worker behind `exports.default` is loaded before this mock, so the per-shard reads are checked on
// `listMyCompanies` imported afresh after `vi.resetModules()`.
const shardQueries = vi.hoisted(() => ({
  watched: new Set<string>(),
  seen: [] as { shardId: string; sql: string; params: unknown[] }[],
}))

vi.mock('../../../_shared/_repo/shard.d1.repo', async (original) => {
  const real = await original<typeof import('../../../_shared/_repo/shard.d1.repo')>()
  const workers = await import('cloudflare:workers')

  return {
    // The real client, built on a database that records: both watched shards name DB_SHARD_1, the only
    // local database.
    shardClient: (clientEnv: GlobalDbEnv, shardId: string) => {
      if (!shardQueries.watched.has(shardId)) return real.shardClient(clientEnv, shardId)
      const recordingEnv = { ...clientEnv, DB_SHARD_1: recording(workers.env.DB_SHARD_1, shardId) }

      return real.shardClient(recordingEnv, shardId)
    },
  }
})

// The real statement behind each recording one, so a batch gets what D1 made.
const unwrapped = new WeakMap<object, D1PreparedStatement>()

function recording(db: ShardDatabase, shardId: string): ShardDatabase {
  return new Proxy(db, {
    get(target, key) {
      if (key === 'prepare')
        return (sql: string) => recordingStatement(target.prepare(sql), { shardId, sql })
      if (key === 'batch')
        return (statements: D1PreparedStatement[]) =>
          target.batch(statements.map((statement) => unwrapped.get(statement) ?? statement))
      const value: unknown = Reflect.get(target, key)
      return typeof value === 'function' ? value.bind(target) : value
    },
  })
}

function recordingStatement(
  statement: D1PreparedStatement,
  { shardId, sql }: { shardId: string; sql: string },
): D1PreparedStatement {
  const proxy = new Proxy(statement, {
    get(target, key) {
      if (key === 'bind')
        return (...params: unknown[]) => {
          shardQueries.seen.push({ shardId, sql, params })
          return recordingStatement(target.bind(...params), { shardId, sql })
        }
      const value: unknown = Reflect.get(target, key)
      return typeof value === 'function' ? value.bind(target) : value
    },
  })
  unwrapped.set(proxy, statement)

  return proxy
}

// The role reads each shard got, and the company ids among their parameters.
function roleReadsOf(shardId: string, tenantIds: string[]) {
  const reads = shardQueries.seen.filter(
    (query) => query.shardId === shardId && /core_assignments/.test(query.sql),
  )
  const tenants = reads.flatMap(({ params }) =>
    params.filter((param): param is string => tenantIds.includes(String(param))),
  )

  return { count: reads.length, tenants: [...new Set(tenants)].sort() }
}

// Ticket #447: the role of each company comes from its own shard, read with that shard's client only.
describe('GET /api/companies, my role read per shard', () => {
  it("@id:companies-447-2 companies on two shards each get the role from their own shard, read with that shard's client only", async () => {
    const { token, userId } = await newSession()
    const second = await secondShardOnTheSameDatabase()
    shardQueries.watched.add('shard-1')
    shardQueries.watched.add(second.id)
    try {
      const first = await addCompanyWithRoles(userId, { name: 'Alfa', roles: ['admin'] })
      const other = await addCompanyWithRoles(userId, {
        name: 'Beta',
        roles: ['viewer'],
        shardId: second.id,
      })
      const another = await addCompanyWithRoles(userId, {
        name: 'Gamma',
        roles: ['owner'],
        shardId: second.id,
      })

      const { items } = await page(token)

      expect(items.map(({ name, role }) => ({ name, role }))).toEqual([
        { name: 'Alfa', role: 'admin' },
        { name: 'Beta', role: 'viewer' },
        { name: 'Gamma', role: 'owner' },
      ])
      expect(slugs(items)).toEqual([first.slug, other.slug, another.slug])

      // One role query per shard, each with only the companies that live there.
      vi.resetModules()
      const { listMyCompanies } = await import('./list-my-companies.logic')
      shardQueries.seen.length = 0
      await listMyCompanies(env, {
        userId,
        query: { page: 1, pageSize: 100, q: '', sort: 'name', filters: {} },
      })
      const tenantIds = [first.id, other.id, another.id]
      expect(roleReadsOf('shard-1', tenantIds)).toEqual({ count: 1, tenants: [first.id] })
      expect(roleReadsOf(second.id, tenantIds)).toEqual({
        count: 1,
        tenants: [other.id, another.id].sort(),
      })
    } finally {
      shardQueries.watched.clear()
      shardQueries.seen.length = 0
      await second.remove()
    }
  })

  it('@id:companies-447-2 a shard that cannot be reached fails closed: no list, no role of another shard', async () => {
    const { token, userId } = await newSession()
    const unreachable = `shard-test-${crypto.randomUUID()}`
    // A binding this environment does not have, so the shard client refuses it (@id:companies-90-12).
    await env.DB_GLOBAL.prepare(
      "INSERT INTO core_shards (id, engine, binding_name, created_at) VALUES (?, 'd1', ?, ?)",
    )
      .bind(unreachable, `DB_SHARD_${random()}`, AT)
      .run()
    await addCompanyWithRoles(userId, { name: 'Alfa', roles: ['owner'] })
    await addCompanyWithRoles(userId, { name: 'Beta', roles: [], shardId: unreachable })

    const response = await list(token)

    expect(response.status).toBeGreaterThanOrEqual(500)
    expect(await response.text()).not.toContain('Alfa')
    // Alone it takes under half a second. With every workspace's tests at once (the full `pnpm check`, CI)
    // the shared workerd pool starves and it passed 5 s: the limit is for that load, not for this test. The
    // pre-commit runs only the touched workspaces (ADR-0017), so that load comes only before the PR.
  }, 15_000)
})
