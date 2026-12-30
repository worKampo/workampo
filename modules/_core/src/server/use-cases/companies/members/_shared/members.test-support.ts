import { env } from 'cloudflare:workers'
import { ampleLimit, asCaller, byUser } from '../../units/units.shard.test-support'
import type { Company } from '../../units/units.test-support'
import type { Caller } from '../access-change/access-change.logic'

// Tickets #593 and #594: the logic of giving, changing and removing accesses, called without its routes, and of
// removing a member, and the rows of both databases its tests read.

// The company as the logic receives it, called by `person`: what requireMember leaves on the request, and the
// person's user, who stamps the writes.
export const as = async (company: Company, person: { userId: string }): Promise<Caller> => ({
  ...(await asCaller(company, person.userId)),
  ...byUser(person.userId),
  limit: ampleLimit,
})

// The member's accesses in the shard, by unit, each with its role and when it was created.
export async function accessesOf(company: Company, memberId: string) {
  const { results } = await env.DB_SHARD_1.prepare(
    'SELECT unit_id, role_key, created_at FROM core_member_access WHERE tenant_id = ? AND member_id = ? ORDER BY unit_id, role_key',
  )
    .bind(company.id, memberId)
    .all<{ unit_id: string; role_key: string; created_at: string }>()

  return results
}

// Every access of the company, to check that a refused change left everything as it was.
export async function allAccesses(company: Company) {
  const { results } = await env.DB_SHARD_1.prepare(
    'SELECT id, member_id, role_key, unit_id, created_at FROM core_member_access WHERE tenant_id = ? ORDER BY id',
  )
    .bind(company.id)
    .all()

  return results
}

// The member's row of the company in DB_GLOBAL: status and the copy of the main role.
export async function membershipOf(memberId: string) {
  return env.DB_GLOBAL.prepare('SELECT status, main_role FROM core_user_membership WHERE id = ?')
    .bind(memberId)
    .first<{ status: string; main_role: string | null }>()
}

// The member's row in the shard.
export async function shardMemberOf(company: Company, memberId: string) {
  return env.DB_SHARD_1.prepare('SELECT status FROM core_member WHERE tenant_id = ? AND id = ?')
    .bind(company.id, memberId)
    .first<{ status: string }>()
}

// An access written straight into the shard, created at `createdAt`.
export async function insertAccess(
  company: Company,
  {
    memberId,
    roleKey,
    unitId,
    createdAt,
  }: { memberId: string; roleKey: string; unitId: string; createdAt: string },
) {
  await env.DB_SHARD_1.prepare(
    'INSERT INTO core_member_access (id, tenant_id, member_id, role_key, unit_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  )
    .bind(crypto.randomUUID(), company.id, memberId, roleKey, unitId, createdAt)
    .run()
}

// The member set «leaving» in both databases, as removeMember leaves them before the shard's cleanup (#594).
export async function setLeaving(company: Company, memberId: string) {
  const at = new Date().toISOString()
  await env.DB_GLOBAL.prepare(
    "UPDATE core_user_membership SET status = 'leaving', updated_at = ? WHERE tenant_id = ? AND id = ?",
  )
    .bind(at, company.id, memberId)
    .run()
  await env.DB_SHARD_1.prepare(
    "UPDATE core_member SET status = 'leaving', updated_at = ? WHERE tenant_id = ? AND id = ?",
  )
    .bind(at, company.id, memberId)
    .run()
}

// `env` whose shard refuses to write the member, as a failure between the two databases would: to update them or, with
// `delete`, to end their cleanup. Only the first `times`.
export function shardMemberWriteFails(write: 'update' | 'delete' = 'update', times = Infinity) {
  const refused = write === 'update' ? /^update\s+"core_member"/i : /^delete from "core_member"/i
  let left = times
  // What is set on it stays here: Sentry replaces `prepare`, and in the real shard it would call itself for ever.
  const own: Record<PropertyKey, unknown> = {
    prepare(query: string) {
      if (refused.test(query) && left-- > 0) throw new Error('shard unavailable')
      return env.DB_SHARD_1.prepare(query)
    },
  }

  return {
    ...env,
    DB_SHARD_1: new Proxy(env.DB_SHARD_1, {
      get(target, prop) {
        if (Object.hasOwn(own, prop)) return own[prop]
        const value = Reflect.get(target, prop, target)
        return typeof value === 'function' ? value.bind(target) : value
      },
      // biome-ignore lint/complexity/useMaxParams: the signature is the Proxy's.
      set: (_, prop, value) => Reflect.set(own, prop, value),
    }),
  }
}

type Base = 'global' | 'shard'

type Database = typeof env.DB_GLOBAL

const RUNS = new Set(['run', 'all', 'raw', 'first'])

// `env` whose two databases log, in order, each statement run or batch sent: one call each. `meanwhile` runs once,
// right after the first batch of the shard (the read), as a concurrent change would.
export function recording(meanwhile?: () => Promise<unknown>) {
  const calls: Base[] = []
  let pending = meanwhile
  const wrap = (db: Database, base: Base): Database => {
    const real = new WeakMap<object, D1PreparedStatement>()
    const statement = (target: D1PreparedStatement): D1PreparedStatement => {
      const wrapped = new Proxy(target, {
        get(inner, prop) {
          if (prop === 'bind') return (...values: unknown[]) => statement(inner.bind(...values))
          const value = Reflect.get(inner, prop, inner)
          if (typeof value !== 'function') return value
          if (typeof prop === 'string' && RUNS.has(prop))
            return (...args: unknown[]) => {
              calls.push(base)
              return value.apply(inner, args)
            }
          return value.bind(inner)
        },
      })
      real.set(wrapped, target)
      return wrapped
    }
    return new Proxy(db, {
      get(target, prop) {
        if (prop === 'prepare') return (query: string) => statement(target.prepare(query))
        if (prop === 'batch')
          return async (statements: D1PreparedStatement[]) => {
            calls.push(base)
            const results = await target.batch(statements.map((one) => real.get(one) ?? one))
            const concurrent = base === 'shard' ? pending : undefined
            pending = undefined
            await concurrent?.()
            return results
          }
        const value = Reflect.get(target, prop, target)
        return typeof value === 'function' ? value.bind(target) : value
      },
    })
  }

  return {
    calls,
    env: {
      ...env,
      DB_GLOBAL: wrap(env.DB_GLOBAL, 'global'),
      DB_SHARD_1: wrap(env.DB_SHARD_1, 'shard'),
    },
  }
}
