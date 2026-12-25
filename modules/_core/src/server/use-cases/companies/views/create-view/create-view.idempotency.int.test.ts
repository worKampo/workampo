import { expectProblem } from '@workampo/server/testing/api-requests'
import { describe, expect, it } from 'vitest'
import { addMember } from '../../units/units.test-support'
import {
  apiOf,
  HISTORY,
  listed,
  namesOf,
  newKey,
  northwindViews,
  stateOf,
  UNITS,
  type View,
} from '../views.test-support'

// Ticket #356: POST /api/t/:slug/views needs an Idempotency-Key, as the units do (ADR-0098).

const BODY = { table: UNITS, name: 'Mis almacenes', state: stateOf() }
const MISMATCH = { status: 422, code: 'companies.idempotency_mismatch' }

describe('POST /api/t/:slug/views, Idempotency-Key', () => {
  for (const [what, key] of [
    ['no key', null],
    ['a key that is not a UUID', 'not-a-uuid'],
    ['an empty key', ''],
  ] as const)
    it(`@id:companies-356-1 ${what} is refused and nothing is saved`, async () => {
      const { api } = await northwindViews()

      await expectProblem(await api.create(BODY, key), {
        status: 400,
        code: 'companies.invalid_request',
      })
      expect(await namesOf(api)).toEqual([])
    })

  it('@id:companies-356-1 the same key and body again gives the same view, saved once', async () => {
    const { api } = await northwindViews()
    const key = newKey()

    const first = await api.create(BODY, key)
    const again = await api.create(BODY, key)

    expect([first.status, again.status]).toEqual([201, 201])
    const view = await first.json<View>()
    expect(await again.json()).toEqual(view)
    expect((await listed(api)).items).toEqual([view])
  })

  it('@id:companies-356-1 the same key sent twice at once saves one view', async () => {
    const { api } = await northwindViews()
    const key = newKey()

    const answers = await Promise.all([api.create(BODY, key), api.create(BODY, key)])

    expect(answers.map((answer) => answer.status)).toEqual([201, 201])
    const [a, b] = await Promise.all(answers.map((answer) => answer.json<View>()))
    expect(a?.id).toBe(b?.id)
    expect(await namesOf(api)).toEqual(['Mis almacenes'])
  })

  it('@id:companies-356-8 a retry of the view that reached the cap gives that view, not the cap', async () => {
    const { api } = await northwindViews({ cap: 1 })
    const key = newKey()
    const first = await api.create(BODY, key)
    expect(first.status).toBe(201)

    const again = await api.create(BODY, key)

    expect(again.status).toBe(201)
    expect((await again.json<View>()).id).toBe((await first.json<View>()).id)
  })

  it('@id:companies-356-1 the same key with another name, table or state answers 422 and saves nothing', async () => {
    const { api } = await northwindViews()
    const key = newKey()
    expect((await api.create(BODY, key)).status).toBe(201)

    for (const other of [
      { ...BODY, name: 'Otra' },
      { ...BODY, table: HISTORY },
      { ...BODY, state: stateOf({ q: 'norte' }) },
    ])
      await expectProblem(await api.create(other, key), MISMATCH)
    expect(await namesOf(api)).toEqual(['Mis almacenes'])
    expect(await namesOf(api, HISTORY)).toEqual([])
  })

  it('@id:companies-356-5 the same key and body from another person never gives them the view', async () => {
    const { company, api } = await northwindViews()
    const bea = apiOf(await addMember(company, { roles: [{ role: 'admin' }] }), company)
    const key = newKey()
    expect((await api.create(BODY, key)).status).toBe(201)

    await expectProblem(await bea.create(BODY, key), MISMATCH)

    expect(await namesOf(bea)).toEqual([])
  })

  it('@id:companies-356-5 the same key in another company saves a view there', async () => {
    const [northwind, other] = [await northwindViews(), await northwindViews()]
    const key = newKey()
    const first = await northwind.api.create(BODY, key)
    expect(first.status).toBe(201)

    const there = await other.api.create(BODY, key)

    expect(there.status).toBe(201)
    expect((await there.json<View>()).id).not.toBe((await first.json<View>()).id)
  })
})
