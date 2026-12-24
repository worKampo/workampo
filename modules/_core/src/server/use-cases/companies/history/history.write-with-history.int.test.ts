import { env } from 'cloudflare:workers'
import { newId } from '@workampo/server/crypto/uuid'
import { describe, expect, it } from 'vitest'
import { coreAuditEvents } from '#module'
import { units } from '#server/db/schema/shard.d1'
import { type AuditEntry, writeWithHistory } from '../../_shared/_repo/audit-event.d1.repo'
import { shardClient } from '../../_shared/_repo/shard.d1.repo'
import { activeSetIs } from '../_repo/units/unit-active-set.d1.repo'

// Ticket #75: the one way a repo writes a change with its entries of the company history.

const AT = '2026-12-23T10:00:00.000Z'

// A company with its root unit alone, and a change of it, a unit created under the root, with the entry the test
// completes.
async function company() {
  const db = await shardClient(env, 'shard-1')
  const [id, unitId] = [newId(), newId()]
  const root = {
    id,
    tenantId: id,
    name: 'Northwind',
    kind: 'company',
    path: `${id}/`,
    isActive: true,
    createdAt: AT,
    updatedAt: AT,
    updatedBy: 'user-1',
  }
  await db.insert(units).values(root)
  const change = db
    .insert(units)
    .values({ ...root, id: unitId, parentId: id, name: 'Sede Norte', path: `${id}/${unitId}/` })
    .returning({ id: units.id })
  const onlyRootIsOn = activeSetIs({ tenantId: id, path: root.path, side: 'above' }, [id])
  const entry: AuditEntry = {
    tenantId: id,
    event: coreAuditEvents['core.units.created'],
    targetId: unitId,
    changes: [{ field: 'name', type: 'text', before: null, after: 'Sede Norte' }],
    consequences: [],
    units: { direct: [unitId], above: [id] },
    when: onlyRootIsOn,
    by: { userId: 'user-1', requestId: 'request-1' },
    at: AT,
  }

  return { db, id, unitId, change, entry }
}

const stored = async (tenantId: string) => {
  const rows = async (table: string) =>
    (
      await env.DB_SHARD_1.prepare(`SELECT * FROM ${table} WHERE tenant_id = ? ORDER BY 1`)
        .bind(tenantId)
        .all<Record<string, string | number>>()
    ).results

  return { events: await rows('core_audit_events'), units: await rows('core_audit_event_units') }
}

describe('writeWithHistory', () => {
  it('@id:companies-75-2 gives what the change returned, and stores its entry with the units it touches', async () => {
    const { db, id, unitId, change, entry } = await company()

    expect(await writeWithHistory(db, { change: [change], entries: [entry] })).toEqual([
      { id: unitId },
    ])

    const { events, units: touched } = await stored(id)
    // Not the whole row: this test also runs against the migrations of a later branch, which may add a column.
    expect(events).toEqual([
      expect.objectContaining({
        id: expect.any(String),
        tenant_id: id,
        actor_id: 'user-1',
        action: 'core.units.created',
        target_type: 'unit',
        target_id: unitId,
        changes: '[{"field":"name","type":"text","before":null,"after":"Sede Norte"}]',
        consequences: '[]',
        request_id: 'request-1',
        created_at: AT,
      }),
    ])
    const row = { event_id: events[0]?.id, tenant_id: id, created_at: AT }
    expect(touched).toHaveLength(2)
    expect(touched).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          ...row,
          unit_id: unitId,
          unit_name: 'Sede Norte',
          is_direct: 1,
        }),
        expect.objectContaining({ ...row, unit_id: id, unit_name: 'Northwind', is_direct: 0 }),
      ]),
    )
  })

  it('@id:companies-75-3 an entry whose condition does not hold is not written, nor its units', async () => {
    const { db, id, change, entry } = await company()
    const when = activeSetIs({ tenantId: id, path: `${id}/`, side: 'above' }, [newId()])

    await writeWithHistory(db, { change: [change], entries: [{ ...entry, when }] })

    expect(await stored(id)).toEqual({ events: [], units: [] })
  })

  it('@id:companies-75-6 the entries of one change keep the order given', async () => {
    const { db, id, change, entry } = await company()
    const given = ['core.company.created', 'core.units.moved', 'core.units.created'] as const

    await writeWithHistory(db, {
      change: [change],
      entries: given.map((key) => ({ ...entry, event: coreAuditEvents[key] })),
    })

    expect((await stored(id)).events.map(({ action }) => action)).toEqual(given)
  })

  it('@id:companies-75-5 an entry can touch more units than D1 binds values', async () => {
    const { db, id, change, entry } = await company()
    const inside = Array.from({ length: 150 }, () => newId())
    await env.DB_SHARD_1.batch(
      inside.map((unitId) =>
        env.DB_SHARD_1.prepare(
          `INSERT INTO core_units (id, tenant_id, parent_id, name, kind, path, is_active, created_at, updated_at, updated_by)
            VALUES (?1, ?2, ?2, ?1, 'Área', ?2 || '/' || ?1 || '/', 1, ?3, ?3, 'user-1')`,
        ).bind(unitId, id, AT),
      ),
    )

    await writeWithHistory(db, {
      change: [change],
      entries: [{ ...entry, units: { direct: inside, above: [id] } }],
    })

    const touched = (await stored(id)).units
    expect(touched).toHaveLength(151)
    expect(touched.filter((unit) => unit.is_direct === 0).map((unit) => unit.unit_id)).toEqual([id])
  })

  it('@id:companies-75-10 a unit of another company is never among the units of an entry', async () => {
    const [mine, other] = [await company(), await company()]

    await writeWithHistory(mine.db, {
      change: [mine.change],
      entries: [{ ...mine.entry, units: { direct: [mine.unitId, other.id], above: [] } }],
    })

    expect((await stored(mine.id)).units.map((unit) => unit.unit_id)).toEqual([mine.unitId])
    expect(await stored(other.id)).toEqual({ events: [], units: [] })
  })

  it('@id:companies-75-9 what is not an id nor a field stops the write, change included', async () => {
    const { db, id, change, entry } = await company()
    const named = { userId: 'user-1', effect: 'loses', roleKey: 'member', name: 'Ana' } as const

    await expect(
      writeWithHistory(db, {
        change: [change],
        entries: [{ ...entry, consequences: [named] }],
      }),
    ).rejects.toThrow()

    expect(await stored(id)).toEqual({ events: [], units: [] })
    const { results } = await env.DB_SHARD_1.prepare(
      'SELECT id FROM core_units WHERE tenant_id = ?',
    )
      .bind(id)
      .all()
    expect(results).toEqual([{ id }])
  })
})
