import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { addMember, type Company, type Person } from '../../units/units.test-support'
import { deleteAccount, emailOf, leave, nameAccount } from '../history.people.test-support'
import { historyRows, northwind } from '../history.test-support'
import { historyCall, historyPage, insertEntry, minutesAgo } from './list-history.test-support'

// Ticket #595, E3: entries hold user ids. The name comes from the company while the person is in it, from their
// account once they left, and from nowhere when the account is gone; the email, never.

const REMOVED = 'core.members.removed'

async function withLucia() {
  const { company, tree } = await northwind()
  const lucia = await addMember(company, { roles: [{ role: 'admin' }], name: 'Lucía' })
  const pablo = await addMember(company, {
    roles: [{ role: 'member', unitId: tree.sedeNorte.id }],
    name: 'Pablo Ruiz',
  })
  await nameAccount(pablo.userId, 'Pablo Ruiz')

  return { company, tree, lucia, pablo, caller: { token: lucia.token, slug: company.slug } }
}

// The entry #594 will write when `by` removes `person`.
const removal = (company: Company, { by, person }: { by: Person; person: Person }) =>
  insertEntry(company, {
    at: minutesAgo(5),
    actorId: by.userId,
    action: REMOVED,
    target: { type: 'member', id: person.userId },
    changes: [{ field: 'member', type: 'person', before: person.userId, after: null }],
    consequences: [{ userId: person.userId, effect: 'loses', roleKey: 'member' }],
  })

describe('the people of an entry', () => {
  it('@id:companies-595-3 a deleted account comes with no name wherever the entry names it', async () => {
    const { company, lucia, pablo, caller } = await withLucia()
    const email = await emailOf(pablo.userId)
    await removal(company, { by: lucia, person: pablo })
    await leave(company, pablo)
    await deleteAccount(pablo)
    const stored = JSON.stringify(await historyRows(company.id))
    for (const value of ['Pablo Ruiz', email]) expect(stored).not.toContain(value)

    const { items } = await historyPage(caller, { 'f.action': REMOVED })

    const deleted = { userId: pablo.userId, name: null, state: 'deleted' }
    expect(items).toHaveLength(1)
    expect(items[0]).toMatchObject({
      actor: { type: 'person', userId: lucia.userId, name: 'Lucía', state: 'member' },
      target: { type: 'member', ...deleted },
      changes: [{ field: 'member', type: 'person', before: deleted, after: null }],
      consequences: [{ person: deleted, effect: 'loses', roleKey: 'member' }],
    })
  })

  it('@id:companies-595-4 who left comes with the name of their account, also as the one who did it', async () => {
    const { company, lucia, pablo, caller } = await withLucia()
    await removal(company, { by: lucia, person: pablo })
    const done = await insertEntry(company, {
      at: minutesAgo(9),
      actorId: pablo.userId,
      target: { type: 'company', id: company.id },
    })
    await leave(company, pablo)
    // The account may have another name by now: it is the one there is.
    await nameAccount(pablo.userId, 'Pablo Ruiz Gil')

    const left = { userId: pablo.userId, name: 'Pablo Ruiz Gil', state: 'left' }
    const removed = await historyPage(caller, { 'f.action': REMOVED })
    expect(removed.items.map((item) => item.target)).toEqual([{ type: 'member', ...left }])
    const byPablo = await historyPage(caller, { 'f.actorId': pablo.userId })
    expect(byPablo.items.map(({ id, actor }) => ({ id, actor }))).toEqual([
      { id: done, actor: { type: 'person', ...left } },
    ])
  })

  it('@id:companies-595-4 who left without ever giving a name has none, and their email does not take its place', async () => {
    const { company, lucia, caller } = await withLucia()
    const bea = await addMember(company, { roles: [{ role: 'viewer' }], name: 'Bea' })
    await removal(company, { by: lucia, person: bea })
    await leave(company, bea)

    const { items } = await historyPage(caller, { 'f.action': REMOVED })

    expect(items.map((item) => item.target)).toEqual([
      { type: 'member', userId: bea.userId, name: null, state: 'left' },
    ])
  })

  it('@id:companies-595-4 someone suspended is still a member, with their name in the company', async () => {
    const { company, lucia, pablo, caller } = await withLucia()
    await removal(company, { by: lucia, person: pablo })
    for (const { db, table } of [
      { db: env.DB_SHARD_1, table: 'core_members' },
      { db: env.DB_GLOBAL, table: 'core_memberships' },
    ]) {
      const { meta } = await db
        .prepare(`UPDATE ${table} SET status = 'suspended' WHERE id = ?`)
        .bind(pablo.memberId)
        .run()
      expect(meta.changes).toBe(1)
    }

    const { items } = await historyPage(caller, { 'f.action': REMOVED })

    expect(items.map((item) => item.target)).toEqual([
      { type: 'member', userId: pablo.userId, name: 'Pablo Ruiz', state: 'member' },
    ])
  })

  it('@id:companies-595-4 someone being removed right now is already out', async () => {
    const { company, lucia, pablo, caller } = await withLucia()
    await removal(company, { by: lucia, person: pablo })
    await env.DB_SHARD_1.prepare("UPDATE core_members SET status = 'leaving' WHERE id = ?")
      .bind(pablo.memberId)
      .run()
    await nameAccount(pablo.userId, 'Pablo Ruiz Gil')

    const { items } = await historyPage(caller, { 'f.action': REMOVED })

    expect(items.map((item) => item.target)).toEqual([
      { type: 'member', userId: pablo.userId, name: 'Pablo Ruiz Gil', state: 'left' },
    ])
  })

  it('@id:companies-595-3 no email of anyone, in or out of the company, is in the answer', async () => {
    const { company, lucia, pablo, caller } = await withLucia()
    await removal(company, { by: lucia, person: pablo })
    const { results } = await env.DB_SHARD_1.prepare(
      'SELECT email FROM core_members WHERE tenant_id = ?',
    )
      .bind(company.id)
      .all<{ email: string }>()
    const emails = [...results.map((row) => row.email), await emailOf(pablo.userId)]
    expect(emails.length).toBeGreaterThanOrEqual(5)
    await leave(company, pablo)

    const response = await historyCall(caller, {})

    expect(response.status).toBe(200)
    const body = await response.text()
    expect(body).toContain(pablo.userId)
    for (const email of emails) expect(body).not.toContain(email)
  })

  it('@id:companies-595-3 an entry with more people than a query takes values still brings them all', async () => {
    const { company, lucia, caller } = await withLucia()
    const people = Array.from({ length: 120 }, () => crypto.randomUUID())
    await insertEntry(company, {
      at: minutesAgo(5),
      actorId: lucia.userId,
      action: 'core.units.deactivated',
      target: { type: 'company', id: company.id },
      consequences: people.map((userId) => ({ userId, effect: 'loses', roleKey: 'member' })),
    })

    const { items } = await historyPage(caller, { 'f.action': 'core.units.deactivated' })

    expect(items[0]?.consequences.map(({ person }) => person)).toEqual(
      people.map((userId) => ({ userId, name: null, state: 'deleted' })),
    )
  })
})
