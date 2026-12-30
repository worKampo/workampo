import { env } from 'cloudflare:workers'
import { createApp } from '@workampo/server/http/create-app'
import { expectProblem, newIp } from '@workampo/server/testing/api-requests'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ALMACEN_NORTE,
  on,
  permissionsOf,
  ROOT,
  SEDE_NORTE,
} from '#domain/companies/permissions/_shared/permissions.test-support'
import { coreApi } from '../../../contract'
import { parseCoreEnv } from '../../../env'
import { newSession, ORIGIN } from '../../creation/create-company/create-company.test-support'
import { shardUnits } from '../../units/units.shard.test-support'
import { addMember } from '../../units/units.test-support'
import { canUndo } from '../_shared/undoable.logic'
import { type Entry, entriesOf, unitEntries } from '../history.test-support'
import {
  historyCall,
  insertSupportEntry,
  minutesAgo,
} from '../list-history/list-history.test-support'
import {
  caller,
  change,
  example,
  NOT_FOUND,
  NOT_UNDOABLE,
  personIn,
  record,
  type Saved,
  undo,
  undone,
  unitOf,
} from './undo-change.test-support'

// Ticket #662: an undo asks for what the edit asks, and answers its errors.

describe('who and what an undo is refused to', () => {
  it('@id:companies-662-1 who manages the unit but cannot see the history undoes their change', async () => {
    const { company, tree } = await example()
    const marc = await addMember(company, {
      name: 'Marc',
      roles: [{ role: 'admin', unitId: tree.sedeNorte.id }],
    })
    const asMarc = personIn(company, marc)
    const renamed = await change(asMarc, { id: tree.almacenNorte.id, name: 'Almacén Nrote' })
    expect((await historyCall(caller(asMarc), {})).status).toBe(403)

    await undone(asMarc, renamed)

    expect((await unitOf(company, tree.almacenNorte.id)).name).toBe('Almacén Norte')
  })

  it('@id:companies-662-6 who sees the unit but does not manage it gets 403, and nothing changes', async () => {
    const { company, tree, asLuis } = await example()
    const reader = await addMember(company, { name: 'Bea', roles: [{ role: 'viewer' }] })
    const branchAdmin = await addMember(company, {
      name: 'Marc',
      roles: [{ role: 'admin', unitId: tree.sedeNorte.id }],
    })
    const renamed = await change(asLuis, { id: tree.almacenSur.id, name: 'Almacén Centro' })
    const before = { units: await shardUnits(company), entries: await unitEntries(company) }

    for (const person of [reader, branchAdmin])
      await expectProblem(await undo(personIn(company, person), renamed), {
        status: 403,
        code: 'companies.forbidden',
      })

    expect(await shardUnits(company)).toEqual(before.units)
    expect(await unitEntries(company)).toEqual(before.entries)
    expect((await record(asLuis, renamed)).canUndo).toBe(true)
  })

  it('@id:companies-662-8 a move and the creation of the company are not undone', async () => {
    const { company, tree, asLuis, units } = await example()
    expect((await units.move(tree.almacenNorte.id, tree.sedeSur.id)).status).toBe(200)
    const entries = await entriesOf(company.id)
    const before = await shardUnits(company)
    const reader = await addMember(company, { name: 'Bea', roles: [{ role: 'viewer' }] })

    for (const action of ['core.units.moved', 'core.company.created']) {
      const entry = entries.find((row) => row.action === action) as Entry
      expect((await record(asLuis, entry.id)).canUndo, action).toBe(false)
      await expectProblem(await undo(asLuis, entry.id), NOT_UNDOABLE)
      // Whoever does not see the history is not told that the entry is there.
      await expectProblem(await undo(personIn(company, reader), entry.id), NOT_FOUND)
    }

    expect(await shardUnits(company)).toEqual(before)
    expect(await entriesOf(company.id)).toEqual(entries)
  })

  it('what support did cannot be undone', async () => {
    const { company, asLuis } = await example()
    const id = await insertSupportEntry(company, {
      actorId: crypto.randomUUID(),
      reason: 'Support request 42',
      at: minutesAgo(1),
    })

    expect((await record(asLuis, id)).canUndo).toBe(false)
    await expectProblem(await undo(asLuis, id), NOT_FOUND)
  })

  it('answers the same 404 for an entry of another company and for one that does not exist', async () => {
    const mine = await example()
    const other = await example()
    const theirs = await change(other.asLuis, {
      id: other.tree.almacenSur.id,
      name: 'Almacén Centro',
    })
    const before = await shardUnits(other.company)

    for (const id of [theirs, crypto.randomUUID()])
      await expectProblem(await undo(mine.asLuis, id), NOT_FOUND)

    expect(await shardUnits(other.company)).toEqual(before)
    expect(await unitEntries(other.company)).toHaveLength(1)
    await undone(other.asLuis, theirs)
  })

  it('someone outside the company gets 404 and changes nothing', async () => {
    const { company, tree, asLuis } = await example()
    const renamed = await change(asLuis, { id: tree.almacenSur.id, name: 'Almacén Centro' })
    const outsider = { person: await newSession(), company }

    await expectProblem(await undo(outsider, renamed), NOT_FOUND)

    expect((await unitOf(company, tree.almacenSur.id)).name).toBe('Almacén Centro')
    await undone(asLuis, renamed)
  })

  it('an old name a sibling has taken meanwhile is refused as in the edit, with no entry', async () => {
    const { company, tree, asLuis } = await example()
    const renamed = await change(asLuis, { id: tree.almacenNorte.id, name: 'Almacén Centro' })
    await change(asLuis, { id: tree.oficinaNorte.id, name: 'Almacén Norte' })
    const before = { units: await shardUnits(company), entries: await unitEntries(company) }

    await expectProblem(await undo(asLuis, renamed), {
      status: 409,
      code: 'companies.unit_name_taken',
    })

    expect(await shardUnits(company)).toEqual(before.units)
    expect(await unitEntries(company)).toEqual(before.entries)
  })

  it('an old type that no longer fits where the unit is now is refused as in the edit', async () => {
    const { company, tree, asLuis, units } = await example()
    const { id } = tree.sedeSur
    const changed = await change(asLuis, { id, kind: 'Zona' })
    expect((await units.move(id, tree.finanzas.id)).status).toBe(200)
    const before = await unitEntries(company)

    await expectProblem(await undo(asLuis, changed), {
      status: 409,
      code: 'companies.unit_kind_misplaced',
    })

    expect((await unitOf(company, id)).kind).toBe('Zona')
    expect(await unitEntries(company)).toEqual(before)
  })
})

describe('the limit of changes and undoing', () => {
  // The counters are per fixed window: Date is pinned mid-window, near the real time so the sessions stay valid.
  beforeEach(() => {
    const windowMs = Number(env.RATE_LIMIT_WINDOW_SECONDS) * 1000
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(Math.floor(Date.now() / windowMs) * windowMs + windowMs / 2)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('an undo counts as a change, and over the limit it is refused with nothing written', async () => {
    const { company, tree, luis } = await example()
    const { id } = tree.almacenSur
    const app = createApp({ parseEnv: parseCoreEnv, routes: coreApi, pages: [] })
    const limited = ({ path, method, body }: { path: string; method: string; body?: unknown }) =>
      app.request(
        `${ORIGIN}/api/t/${company.slug}${path}`,
        {
          method,
          headers: {
            'CF-Connecting-IP': newIp(),
            Cookie: `__Host-session=${luis.token}`,
            Origin: ORIGIN,
            'Content-Type': 'application/json',
          },
          ...(body !== undefined && { body: JSON.stringify(body) }),
        },
        Object.assign({}, env, { RATE_LIMIT_CHANGES_PER_COMPANY: '2' }),
      )

    const saved = await limited({
      path: `/units/${id}`,
      method: 'PATCH',
      body: { name: 'Almacén Centro' },
    })
    const [renamed] = (await saved.json<Saved>()).changes
    // The pinned clock moves on, so the two entries have their order.
    vi.setSystemTime(Date.now() + 1)
    const undoing = await limited({ path: `/history/${renamed?.id}/undo`, method: 'POST' })
    expect(undoing.status).toBe(200)
    const { id: undoId } = await undoing.json<{ id: string }>()

    await expectProblem(await limited({ path: `/history/${undoId}/undo`, method: 'POST' }), {
      status: 429,
      code: 'api.too_many_changes',
    })
    expect((await unitOf(company, id)).name).toBe('Almacén Sur')
    expect(await unitEntries(company)).toHaveLength(2)
  })
})

const renamed = {
  action: 'core.units.renamed',
  permissions: permissionsOf([on('admin', ROOT)]),
  changes: [{ field: 'name', before: 'Almacén', after: 'Almacén Norte' }],
  isLast: true,
  unit: { path: ALMACEN_NORTE, name: 'Almacén Norte', kind: 'area' },
}

// What the record offers. No role of today sees the history without editing, so its permission is asked here.
describe('canUndo', () => {
  it('the last change of a datum, for whoever can edit it now', () => {
    expect(canUndo(renamed)).toBe(true)
    expect(canUndo({ ...renamed, permissions: permissionsOf([on('admin', SEDE_NORTE)]) })).toBe(
      true,
    )
  })

  it('@id:companies-662-6 not for whoever cannot edit it', () => {
    for (const permissions of [
      permissionsOf([on('viewer', ROOT)]),
      permissionsOf([on('admin', ALMACEN_NORTE)]),
      permissionsOf([]),
    ])
      expect(canUndo({ ...renamed, permissions })).toBe(false)
  })

  it('not an older change, one that is not undone, nor one about something else', () => {
    expect(canUndo({ ...renamed, isLast: false })).toBe(false)
    expect(canUndo({ ...renamed, action: 'core.units.moved' })).toBe(false)
    expect(canUndo({ ...renamed, action: 'core.units.gone' })).toBe(false)
    expect(canUndo({ ...renamed, unit: null })).toBe(false)
  })
})
