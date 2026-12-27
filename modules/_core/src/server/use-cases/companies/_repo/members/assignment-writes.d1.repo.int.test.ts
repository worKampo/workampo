import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { entriesOf } from '../../history/history.test-support'
import {
  addMember,
  type Company,
  ownCompany,
  seedNorthwind,
  type Unit,
} from '../../units/units.test-support'
import { assignmentWritesRepo, type Role } from './assignment-writes.d1.repo'

// Tickets #591 and #413: the write of an access, with no logic of who may write it. One access per person and unit
// (E11), its entry in the history with it or neither, inside its company, and only while everything is as it was read.

const SHARD = 'shard-1'
const LATER = '2026-12-22T10:00:00.000Z'

type Row = { id: string; member_id: string; unit_id: string; role_key: Role; created_at: string }

// The company's accesses in the shard.
async function accessRows(company: Company) {
  const { results } = await env.DB_SHARD_1.prepare(
    'SELECT id, member_id, unit_id, role_key, created_at FROM core_assignments WHERE tenant_id = ? ORDER BY id',
  )
    .bind(company.id)
    .all<Row>()

  return results
}

type Person = { memberId: string; userId: string }

// The access of a person on a unit, as the rules read it before the write.
async function held(company: Company, { person, unit }: { person: Person; unit: Unit }) {
  const row = (await accessRows(company)).find(
    ({ member_id, unit_id }) => member_id === person.memberId && unit_id === unit.id,
  )
  if (!row) throw new Error(`no access of ${person.memberId} on ${unit.id}`)

  return { id: row.id, roleKey: row.role_key }
}

async function northwind() {
  const { owner, company } = await ownCompany('Northwind Logistics')
  const tree = await seedNorthwind(company)
  const ana = await addMember(company, {
    name: 'Ana',
    roles: [
      { role: 'member', unitId: tree.sedeNorte.id },
      { role: 'viewer', unitId: tree.sedeSur.id },
    ],
  })
  const repo = await assignmentWritesRepo(env, SHARD)
  const stamp = {
    tenantId: company.id,
    at: LATER,
    by: { userId: owner.userId, requestId: 'request-1' },
  }
  const accessEntries = async () =>
    (await entriesOf(company.id)).filter(({ action }) => action.startsWith('core.members.access_'))
  // A refused write leaves the accesses and the history as they were.
  const refused = async (change: Omit<Parameters<typeof repo.write>[0], keyof typeof stamp>) => {
    const before = { rows: await accessRows(company), entries: await accessEntries() }
    expect(await repo.write({ ...stamp, ...change })).toEqual([])
    expect({ rows: await accessRows(company), entries: await accessEntries() }).toEqual(before)
  }

  return { owner, company, tree, ana, repo, stamp, accessEntries, refused }
}

describe('giving an access', () => {
  it('gives it where the person had none, created at the given instant, with its entry', async () => {
    const { company, tree, ana, repo, stamp, accessEntries } = await northwind()

    const written = await repo.write({
      ...stamp,
      person: ana,
      unit: tree.finanzas,
      from: null,
      to: 'viewer',
    })

    expect(written).toEqual([{ id: expect.any(String), action: 'core.members.access_given' }])
    expect(await accessRows(company)).toContainEqual(
      expect.objectContaining({
        member_id: ana.memberId,
        unit_id: tree.finanzas.id,
        role_key: 'viewer',
        created_at: LATER,
      }),
    )
    expect(await accessEntries()).toEqual([
      expect.objectContaining({
        id: written[0]?.id,
        target_type: 'member',
        target_id: ana.userId,
        changes: [
          { field: 'role', type: 'role', before: null, after: 'viewer' },
          { field: 'unit', type: 'unit', before: null, after: tree.finanzas.id },
        ],
        consequences: [{ userId: ana.userId, effect: 'gains', roleKey: 'viewer' }],
      }),
    ])
  })

  it('@id:companies-74-11 gives no second access on a unit where the person has one', async () => {
    const { tree, ana, refused } = await northwind()

    await refused({ person: ana, unit: tree.sedeNorte, from: null, to: 'admin' })
  })

  it('gives nothing on a unit or to a member of another company in the same shard', async () => {
    const { tree, ana, refused } = await northwind()
    const other = await northwind()

    await refused({ person: ana, unit: other.tree.finanzas, from: null, to: 'admin' })
    await refused({ person: other.ana, unit: tree.finanzas, from: null, to: 'admin' })
  })

  it('gives nothing once the unit moved or was turned off', async () => {
    const { tree, ana, refused } = await northwind()
    const { id } = tree.almacenNorte

    await refused({ person: ana, unit: { id, path: tree.sedeSur.path }, from: null, to: 'admin' })
    await env.DB_SHARD_1.prepare('UPDATE core_units SET is_active = 0 WHERE id = ?').bind(id).run()
    await refused({ person: ana, unit: tree.almacenNorte, from: null, to: 'admin' })
  })
})

describe('changing an access', () => {
  it('@id:companies-74-11 changes that one alone and keeps it one, with its entry', async () => {
    const { company, tree, ana, repo, stamp, accessEntries } = await northwind()
    const bea = await addMember(company, {
      name: 'Bea',
      roles: [{ role: 'viewer', unitId: tree.sedeNorte.id }],
    })
    const from = await held(company, { person: ana, unit: tree.sedeNorte })
    const others = (await accessRows(company)).filter(({ id }) => id !== from.id)

    const written = await repo.write({
      ...stamp,
      person: ana,
      unit: tree.sedeNorte,
      from,
      to: 'admin',
    })

    expect(written).toHaveLength(1)
    const after = await accessRows(company)
    expect(after.filter(({ id }) => id !== from.id)).toEqual(others)
    expect(after.find(({ id }) => id === from.id)).toMatchObject({
      role_key: 'admin',
      created_at: LATER,
    })
    expect(await held(company, { person: bea, unit: tree.sedeNorte })).toMatchObject({
      roleKey: 'viewer',
    })
    expect(await accessEntries()).toEqual([
      expect.objectContaining({
        action: 'core.members.access_changed',
        changes: [{ field: 'role', type: 'role', before: 'member', after: 'admin' }],
        consequences: [],
      }),
    ])
  })

  it('changes nothing that is no longer as it was read: removed, another role or a moved unit', async () => {
    const { company, tree, ana, repo, stamp, refused } = await northwind()
    const from = await held(company, { person: ana, unit: tree.sedeNorte })
    const change = { person: ana, unit: tree.sedeNorte, from, to: 'admin' as const }

    await refused({ ...change, unit: { id: tree.sedeNorte.id, path: tree.sedeSur.path } })
    await refused({ ...change, from: { ...from, roleKey: 'viewer' } })
    await repo.write({ ...stamp, ...change, to: null })
    await refused(change)
  })
})

describe('removing an access', () => {
  it('removes only that one, with its entry', async () => {
    const { company, tree, ana, repo, stamp, accessEntries } = await northwind()
    const from = await held(company, { person: ana, unit: tree.sedeNorte })
    const others = (await accessRows(company)).filter(({ id }) => id !== from.id)

    await repo.write({ ...stamp, person: ana, unit: tree.sedeNorte, from, to: null })

    expect(await accessRows(company)).toEqual(others)
    expect(await accessEntries()).toEqual([
      expect.objectContaining({
        action: 'core.members.access_removed',
        changes: [
          { field: 'role', type: 'role', before: 'member', after: null },
          { field: 'unit', type: 'unit', before: tree.sedeNorte.id, after: null },
        ],
        consequences: [{ userId: ana.userId, effect: 'loses', roleKey: 'member' }],
      }),
    ])
  })

  it('leaves an access given again since the one it was asked to remove', async () => {
    const { company, tree, ana, repo, stamp, refused } = await northwind()
    const from = await held(company, { person: ana, unit: tree.sedeNorte })
    const change = { person: ana, unit: tree.sedeNorte }
    await repo.write({ ...stamp, ...change, from, to: null })
    await repo.write({ ...stamp, ...change, from: null, to: 'member' })

    await refused({ ...change, from, to: null })
  })

  it('@id:companies-413-4 leaves the last access that lets the person in', async () => {
    const { company, tree, ana, repo, stamp, refused } = await northwind()
    const norte = await held(company, { person: ana, unit: tree.sedeNorte })
    const sur = await held(company, { person: ana, unit: tree.sedeSur })
    await repo.write({ ...stamp, person: ana, unit: tree.sedeNorte, from: norte, to: null })

    await refused({ person: ana, unit: tree.sedeSur, from: sur, to: null })
  })
})

describe('what no write of an access touches', () => {
  it('an owner’s access, though no rule stopped the write, nor one of another company', async () => {
    const { company, tree, ana, refused } = await northwind()
    const other = await northwind()
    const owner = (await accessRows(company)).find(({ role_key }) => role_key === 'owner') as Row
    const owned = {
      person: { memberId: owner.member_id, userId: 'owner' },
      unit: tree.root,
      from: { id: owner.id, roleKey: owner.role_key },
    }
    const from = await held(company, { person: ana, unit: tree.sedeNorte })

    for (const to of ['viewer', null] as const) {
      await refused({ ...owned, to })
      await other.refused({ person: ana, unit: tree.sedeNorte, from, to })
    }
  })

  // #594: an access given or changed to someone leaving would be created after the instant the cleanup keeps, and
  // outlive their removal.
  it.each(['leaving', 'suspended'])('gives and changes nothing of a %s member', async (status) => {
    const { company, tree, ana, refused } = await northwind()
    const from = await held(company, { person: ana, unit: tree.sedeNorte })
    await env.DB_SHARD_1.prepare(
      'UPDATE core_members SET status = ? WHERE tenant_id = ? AND id = ?',
    )
      .bind(status, company.id, ana.memberId)
      .run()

    await refused({ person: ana, unit: tree.finanzas, from: null, to: 'viewer' })
    await refused({ person: ana, unit: tree.sedeNorte, from, to: 'admin' })
  })
})
