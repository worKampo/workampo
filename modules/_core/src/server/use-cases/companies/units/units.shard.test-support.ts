import { env } from 'cloudflare:workers'
import { expect } from 'vitest'
import type { Company } from './units.test-support'

// Ticket #73: the company's units as the shard holds them, to check what a request wrote or left alone.

export type ShardUnit = {
  id: string
  parent_id: string | null
  name: string | null
  kind: string
  path: string
  is_active: number
  updated_at: string
}

// The company's units as the shard holds them, by id.
export async function shardUnits(company: Company) {
  const { results } = await env.DB_SHARD_1.prepare(
    'SELECT id, parent_id, name, kind, path, is_active, updated_at FROM core_units WHERE tenant_id = ? ORDER BY id',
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
