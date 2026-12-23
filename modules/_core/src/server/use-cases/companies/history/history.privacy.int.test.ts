import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { shardUnits } from '../units/units.shard.test-support'
import { addMember, type Company, unitsApi } from '../units/units.test-support'
import {
  actionsOf,
  entriesOf,
  historyRows,
  northwind,
  onlyEntry,
  unitEntries,
} from './history.test-support'

// Ticket #75: the history holds user ids and the names of the units, never a person's name, email or member id
// (ADR-0098), and nothing of another company.

// Everything that identifies the people of the company, except their user id, in the shard and in their accounts.
async function personalData(company: Company) {
  const { results: members } = await env.DB_SHARD_1.prepare(
    'SELECT id, user_id, name, email FROM core_members WHERE tenant_id = ?',
  )
    .bind(company.id)
    .all<{ id: string; user_id: string; name: string; email: string }>()
  const accounts = await Promise.all(
    members.map((member) =>
      env.DB_GLOBAL.prepare('SELECT name, email FROM core_users WHERE id = ?')
        .bind(member.user_id)
        .first<{ name: string | null; email: string }>(),
    ),
  )

  return [
    ...members.flatMap(({ id, name, email }) => [id, name, email]),
    ...accounts.flatMap((account) => [account?.name, account?.email]),
  ].filter((value) => typeof value === 'string' && value !== '')
}

describe('what the history never holds', () => {
  it.fails('@id:companies-75-9 no name, email or member id of anyone, in any column of any entry', async () => {
    const { owner, company, tree, luis, units, activation } = await northwind()
    const bea = await addMember(company, {
      roles: [{ role: 'admin', unitId: tree.sedeNorte.id }],
      name: 'Bea',
    })

    const answers = [
      await units.create({ parentId: tree.sedeSur.id, name: 'Almacén Este', kind: 'Área' }),
      await units.update(tree.finanzas.id, { name: 'Finanzas 2', kind: 'Departamento' }),
      await units.move(tree.almacenNorte.id, tree.sedeSur.id),
      await activation.deactivate(tree.sedeNorte.id),
      await activation.reactivate(tree.sedeNorte.id),
    ]

    expect(answers.map((answer) => answer.status)).toEqual([201, 200, 200, 200, 200])
    const entries = await entriesOf(company.id)
    expect(actionsOf(entries)).toEqual([
      'core.company.created',
      'core.members.owner_assigned',
      'core.units.created',
      'core.units.deactivated',
      'core.units.kind_changed',
      'core.units.moved',
      'core.units.reactivated',
      'core.units.renamed',
    ])
    // The people are there, by their account.
    expect(new Set(entries.map((entry) => entry.actor_id))).toEqual(
      new Set([owner.userId, luis.userId]),
    )
    for (const action of ['core.units.moved', 'core.units.deactivated', 'core.units.reactivated'])
      expect(onlyEntry(entries, action).consequences.map(({ userId }) => userId)).toEqual([
        bea.userId,
      ])
    const stored = JSON.stringify(await historyRows(company.id))
    const personal = await personalData(company)
    expect(personal.length).toBeGreaterThanOrEqual(9)
    for (const value of personal) expect(stored).not.toContain(value)
  })

  it.fails('@id:companies-75-9 an entry keeps the name the unit had then, after another rename', async () => {
    const { company, tree, units } = await northwind()

    for (const name of ['Finanzas 2', 'Finanzas 3'])
      expect((await units.update(tree.finanzas.id, { name })).status).toBe(200)

    const names = (await unitEntries(company)).map(
      (entry) => entry.units.find((unit) => unit.unit_id === tree.finanzas.id)?.unit_name,
    )
    expect(names.sort()).toEqual(['Finanzas 2', 'Finanzas 3'])
  })

  it.fails('@id:companies-75-10 each company has only its own changes and its own units', async () => {
    const companies = [await northwind(), await northwind()] as const

    for (const { company, tree, units, activation } of companies) {
      expect((await units.move(tree.almacenNorte.id, tree.sedeSur.id)).status).toBe(200)
      expect((await activation.deactivate(tree.sedeSur.id)).status).toBe(200)
      expect(actionsOf(await unitEntries(company))).toEqual([
        'core.units.deactivated',
        'core.units.moved',
      ])
    }

    for (const { company, owner, luis } of companies) {
      const own = new Set((await shardUnits(company)).map((unit) => unit.id))
      for (const entry of await entriesOf(company.id)) {
        expect([owner.userId, luis.userId]).toContain(entry.actor_id)
        expect(entry.units.length).toBeGreaterThan(0)
        for (const unit of entry.units) {
          expect(unit.tenant_id).toBe(company.id)
          expect(own.has(unit.unit_id)).toBe(true)
        }
      }
    }
  })

  it.fails('@id:companies-75-10 a change asked for a unit of another company leaves no entry in either', async () => {
    const [mine, other] = [await northwind(), await northwind()]
    const { id } = other.tree.finanzas

    for (const slug of [mine.company.slug, other.company.slug]) {
      const response = await unitsApi(mine.luis.token, slug).update(id, { name: 'Finanzas 2' })
      expect(response.status).toBe(404)
    }

    // Only the two of creating each company.
    for (const { company } of [mine, other]) expect(await entriesOf(company.id)).toHaveLength(2)
  })
})
