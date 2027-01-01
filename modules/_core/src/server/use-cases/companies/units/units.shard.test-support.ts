import { env } from 'cloudflare:workers'
import { expect } from 'vitest'
import type { MemberPermissions } from '#domain/companies/permissions/can/can'
import { readMemberPermissions } from '../member-permissions'
import type { Company } from './units.test-support'
import type { Company as Caller } from './units.unit-scope.logic'

// Ticket #73: the company's units as the shard holds them, to check what a request wrote or left alone.

// Who makes a change, for a repo or a use case called without its route.
export const byUser = (userId: string) => ({ userId, requestId: 'request-1' })

// A limit of changes no test gets to.
export const ampleLimit = { perCompany: 1000, windowSeconds: 600 }

export type ShardUnit = {
  id: string
  parent_id: string | null
  name: string | null
  kind: string
  path: string
  is_active: number
  updated_at: string
  version: number
}

// The company's units as the shard holds them, by id.
export async function shardUnits(company: Company) {
  const { results } = await env.DB_SHARD_1.prepare(
    'SELECT id, parent_id, name, kind, path, is_active, updated_at, version FROM core_unit WHERE tenant_id = ? ORDER BY id',
  )
    .bind(company.id)
    .all<ShardUnit>()

  return results
}

// One root; every other unit's path is its parent's plus its own id, so no unit is inside itself.
export function expectConsistentTree(units: readonly ShardUnit[]) {
  const byId = new Map(units.map((unit) => [unit.id, unit]))
  expect(units.filter((unit) => unit.parent_id === null)).toHaveLength(1)
  for (const unit of units) {
    const ids = unit.path.split('/').filter(Boolean)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids.at(-1)).toBe(unit.id)
    if (unit.parent_id === null) continue
    const parent = byId.get(unit.parent_id)
    expect(parent).toBeDefined()
    expect(unit.path).toBe(`${parent?.path}${unit.id}/`)
  }
}

// The company and the access as a use case receives them, called by the member of `userId`: what requireMember
// leaves on the request.
export async function asCaller(
  company: Company,
  userId: string,
): Promise<{ company: Caller; permissions: MemberPermissions }> {
  const shardId = 'shard-1'
  const read = await readMemberPermissions(env, { tenantId: company.id, shardId, userId })
  if (!read) throw new Error(`no member of ${company.slug} for ${userId}`)

  return {
    company: {
      tenantId: company.id,
      slug: company.slug,
      name: company.name,
      altKey: null,
      shardId,
      version: 1,
      memberId: read.memberId,
    },
    permissions: read.permissions,
  }
}

const RUNS = new Set(['run', 'all', 'raw', 'first'])

// `env` for a use case, whose shard runs `meanwhile` once, right before the first statement whose SQL
// matches `write`, alone or in a batch: what a concurrent request does between the use case's reads and
// its write, every time in that order. With `times`, before each of that many.
export function raceBefore(
  before: RegExp | { write: RegExp; times: number },
  meanwhile: () => Promise<unknown>,
): typeof env {
  const { write, times } = before instanceof RegExp ? { write: before, times: 1 } : before
  const shard = env.DB_SHARD_1
  const real = new WeakMap<object, D1PreparedStatement>()
  const queries = new WeakMap<object, string>()
  let left = times
  const interleave = async (query: string) => {
    if (left === 0 || !write.test(query)) return
    left--
    await meanwhile()
  }
  const wrap = (statement: D1PreparedStatement, query: string): D1PreparedStatement => {
    const wrapped = new Proxy(statement, {
      get(target, prop) {
        if (prop === 'bind') return (...values: unknown[]) => wrap(target.bind(...values), query)
        const value = Reflect.get(target, prop, target)
        if (typeof value !== 'function') return value
        if (typeof prop === 'string' && RUNS.has(prop))
          return async (...args: unknown[]) => {
            await interleave(query)
            return value.apply(target, args)
          }
        return value.bind(target)
      },
    })
    real.set(wrapped, statement)
    queries.set(wrapped, query)
    return wrapped
  }
  const db = new Proxy(shard, {
    get(target, prop) {
      if (prop === 'prepare') return (query: string) => wrap(target.prepare(query), query)
      if (prop === 'batch')
        return async (statements: D1PreparedStatement[]) => {
          for (const statement of statements) await interleave(queries.get(statement) ?? '')
          return target.batch(statements.map((statement) => real.get(statement) ?? statement))
        }
      const value = Reflect.get(target, prop, target)
      return typeof value === 'function' ? value.bind(target) : value
    },
  })

  return { ...env, DB_SHARD_1: db }
}
