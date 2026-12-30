import { env } from 'cloudflare:workers'
import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { addMember, ownCompany, seedNorthwind, unitsApi } from './units/units.test-support'

// Ticket #74: requireMember reads the caller's permissions (membership, assignments with their units, system roles)
// on every request, never from a cache: an access removed, a unit turned off or a membership that stops being
// active counts from the very next request, with the same session. The units routes are the ones these tests
// call; the «Accesos» of a unit need core.members.view there.

const FORBIDDEN = { status: 403, code: 'companies.forbidden' }
const NOT_FOUND = { status: 404, code: 'companies.not_found' }

async function northwindWithBranchAdmin() {
  const { owner, company } = await ownCompany('Northwind Logistics')
  const tree = await seedNorthwind(company)
  // A viewer of the whole company too, so the company still opens when the admin access goes.
  const admin = await addMember(company, {
    roles: [{ role: 'viewer' }, { role: 'admin', unitId: tree.sedeNorte.id }],
    name: 'Bea',
  })

  return { owner, company, tree, admin }
}

const removeAssignment = (memberId: string, unitId: string) =>
  env.DB_SHARD_1.prepare('DELETE FROM core_member_access WHERE member_id = ? AND unit_id = ?')
    .bind(memberId, unitId)
    .run()

const setMembership = (memberId: string, status: string) =>
  env.DB_GLOBAL.prepare('UPDATE core_user_membership SET status = ? WHERE id = ?')
    .bind(status, memberId)
    .run()

describe('the access, read on every request', () => {
  it('@id:companies-74-10 an admin of Sede Norte whose access is removed loses it on the next request, session open', async () => {
    const { company, tree, admin } = await northwindWithBranchAdmin()
    const api = unitsApi(admin.token, company.slug)
    expect((await api.access(tree.almacenNorte.id)).status).toBe(200)

    await removeAssignment(admin.memberId, tree.sedeNorte.id)

    await expectProblem(await api.access(tree.almacenNorte.id), FORBIDDEN)
    await expectProblem(
      await api.update(tree.almacenNorte.id, { name: 'Almacén Central' }),
      FORBIDDEN,
    )
    // The same session still opens the company, with what is left: the viewer access.
    expect((await api.list()).status).toBe(200)
  })

  it('@id:companies-74-10 an access given back counts again on the next request', async () => {
    const { company, tree, admin } = await northwindWithBranchAdmin()
    const api = unitsApi(admin.token, company.slug)
    await removeAssignment(admin.memberId, tree.sedeNorte.id)
    await expectProblem(await api.access(tree.almacenNorte.id), FORBIDDEN)

    await env.DB_SHARD_1.prepare(
      'INSERT INTO core_member_access (id, tenant_id, member_id, role_key, unit_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    )
      .bind(
        crypto.randomUUID(),
        company.id,
        admin.memberId,
        'admin',
        tree.sedeNorte.id,
        new Date().toISOString(),
      )
      .run()

    expect((await api.access(tree.almacenNorte.id)).status).toBe(200)
  })

  it('@id:companies-74-10 a create sent again with the same key, once the access is removed, is refused and creates nothing', async () => {
    const { company, tree, admin } = await northwindWithBranchAdmin()
    const api = unitsApi(admin.token, company.slug)
    const key = crypto.randomUUID()
    const request = { parentId: tree.almacenNorte.id, name: 'Muelle 2', kind: 'Área' }
    expect((await api.create(request, key)).status).toBe(201)
    const count = async () =>
      (
        await env.DB_SHARD_1.prepare('SELECT count(*) AS n FROM core_unit WHERE tenant_id = ?')
          .bind(company.id)
          .first<{ n: number }>()
      )?.n

    const before = await count()
    await removeAssignment(admin.memberId, tree.sedeNorte.id)

    // The replay of the stored unit counts the access of now, not the one that created it.
    await expectProblem(await api.create(request, key), FORBIDDEN)
    expect(await count()).toBe(before)
  })

  it('Sede Norte turned off takes the admin’s permissions on the next request', async () => {
    const { owner, company, tree, admin } = await northwindWithBranchAdmin()
    const api = unitsApi(admin.token, company.slug)
    expect((await api.access(tree.almacenNorte.id)).status).toBe(200)

    await env.DB_SHARD_1.prepare('UPDATE core_unit SET is_active = 0 WHERE id = ?')
      .bind(tree.sedeNorte.id)
      .run()

    await expectProblem(await api.access(tree.almacenNorte.id), FORBIDDEN)
    expect((await unitsApi(owner.token, company.slug).access(tree.almacenNorte.id)).status).toBe(
      200,
    )
  })

  for (const status of ['suspended', 'leaving'])
    it(`a ${status} membership can nothing in the company, whatever its accesses: 404`, async () => {
      const { company, tree, admin } = await northwindWithBranchAdmin()
      const api = unitsApi(admin.token, company.slug)

      await setMembership(admin.memberId, status)

      await expectProblem(await api.list(), NOT_FOUND)
      await expectProblem(await api.access(tree.almacenNorte.id), NOT_FOUND)
      await expectProblem(
        await api.update(tree.almacenNorte.id, { name: 'Almacén Central' }),
        NOT_FOUND,
      )
    })

  it('a member leaving in the shard can nothing either, though the membership still reads active', async () => {
    const { company, tree, admin } = await northwindWithBranchAdmin()

    await env.DB_SHARD_1.prepare("UPDATE core_member SET status = 'leaving' WHERE id = ?")
      .bind(admin.memberId)
      .run()

    await expectProblem(
      await unitsApi(admin.token, company.slug).access(tree.almacenNorte.id),
      NOT_FOUND,
    )
  })
})
