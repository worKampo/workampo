import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { shardUnits } from '../units.shard.test-support'
import { addMember, ownCompany, seedNorthwind, type UnitRow, unitsApi } from '../units.test-support'

// Ticket #73: POST /api/t/:slug/units needs an Idempotency-Key (ADR-0098, the person's decision). A retry with the
// same key and body gives the stored unit; the same key with another body is 422; keys are per company and person (ADR-0056).

describe('POST /api/t/:slug/units, Idempotency-Key', () => {
  const body = { name: 'Almacén Este', kind: 'Área' }

  for (const [what, key] of [
    ['no key', null],
    ['a key that is not a UUID', 'not-a-uuid'],
    ['an empty key', ''],
  ] as const) {
    it(`@id:companies-73-3 ${what} is refused and nothing is created`, async () => {
      const { owner, company } = await ownCompany()

      const response = await unitsApi(owner.token, company.slug).create(
        { parentId: company.id, ...body },
        key,
      )

      await expectProblem(response, { status: 400, code: 'companies.invalid_request' })
      expect(await shardUnits(company)).toHaveLength(1)
    })
  }

  it('@id:companies-73-3 the same key and body again gives the same unit, created once', async () => {
    const { owner, company } = await ownCompany()
    const key = crypto.randomUUID()
    const request = { parentId: company.id, ...body }

    const first = await unitsApi(owner.token, company.slug).create(request, key)
    const again = await unitsApi(owner.token, company.slug).create(request, key)

    expect(first.status).toBe(201)
    expect(again.status).toBe(201)
    const created = await first.json<UnitRow>()
    expect(await again.json<UnitRow>()).toMatchObject({ id: created.id, code: created.code })
    expect(await shardUnits(company)).toHaveLength(2)
  })

  it('@id:companies-73-3 the same key sent twice at once creates one unit', async () => {
    const { owner, company } = await ownCompany()
    const key = crypto.randomUUID()
    const request = { parentId: company.id, ...body }

    const answers = await Promise.all([
      unitsApi(owner.token, company.slug).create(request, key),
      unitsApi(owner.token, company.slug).create(request, key),
    ])

    expect(answers.map((answer) => answer.status)).toEqual([201, 201])
    const [a, b] = await Promise.all(answers.map((answer) => answer.json<UnitRow>()))
    expect(a?.id).toBe(b?.id)
    expect(await shardUnits(company)).toHaveLength(2)
  })

  it('@id:companies-73-3 the same key with another name, kind or parent answers 422 and creates nothing', async () => {
    const { owner, company } = await ownCompany()
    const tree = await seedNorthwind(company)
    const key = crypto.randomUUID()
    const first = await unitsApi(owner.token, company.slug).create(
      { parentId: tree.sedeNorte.id, ...body },
      key,
    )
    expect(first.status).toBe(201)
    const before = await shardUnits(company)

    for (const other of [
      { parentId: tree.sedeNorte.id, name: 'Otro nombre', kind: 'Área' },
      { parentId: tree.sedeNorte.id, name: body.name, kind: 'Zona' },
      { parentId: tree.sedeSur.id, ...body },
    ])
      await expectProblem(await unitsApi(owner.token, company.slug).create(other, key), {
        status: 422,
        code: 'companies.idempotency_mismatch',
      })
    expect(await shardUnits(company)).toEqual(before)
  })

  for (const role of ['admin', 'member']) {
    it(`@id:companies-73-3 the same key and body from another ${role} never gives them the unit`, async () => {
      const { owner, company } = await ownCompany()
      const other = await addMember(company, { roles: [{ role }] })
      const key = crypto.randomUUID()
      const request = { parentId: company.id, ...body }
      expect((await unitsApi(owner.token, company.slug).create(request, key)).status).toBe(201)
      const before = await shardUnits(company)

      await expectProblem(await unitsApi(other.token, company.slug).create(request, key), {
        status: 422,
        code: 'companies.idempotency_mismatch',
      })
      expect(await shardUnits(company)).toEqual(before)
    })
  }

  it('@id:companies-73-3 the same key in another company is independent and creates there', async () => {
    const [a, b] = [await ownCompany(), await ownCompany()]
    const key = crypto.randomUUID()
    const first = await unitsApi(a.owner.token, a.company.slug).create(
      { parentId: a.company.id, ...body },
      key,
    )
    expect(first.status).toBe(201)

    const other = await unitsApi(b.owner.token, b.company.slug).create(
      { parentId: b.company.id, ...body },
      key,
    )

    expect(other.status).toBe(201)
    expect((await other.json<UnitRow>()).id).not.toBe((await first.json<UnitRow>()).id)
    expect(await shardUnits(b.company)).toHaveLength(2)
  })
})
