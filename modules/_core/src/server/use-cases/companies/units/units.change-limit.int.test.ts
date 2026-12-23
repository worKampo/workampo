import { env } from 'cloudflare:workers'
import { createApp } from '@workampo/server/http/create-app'
import { expectProblem, newIp } from '@workampo/server/testing/api-requests'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { coreApi } from '../../contract'
import { parseCoreEnv } from '../../env'
import { ORIGIN } from '../creation/create-company/create-company.test-support'
import { northwind, unitEntries } from '../history/history.test-support'
import { shardUnits } from './units.shard.test-support'
import { addMember } from './units.test-support'

// Ticket #75: the changes of a company's structure in a row have a limit, one for the company and every kind of change.

const LIMIT = 'RATE_LIMIT_CHANGES_PER_COMPANY'

// The counters are per fixed window: Date is pinned mid-window, near the real time so the sessions stay valid.
beforeEach(() => {
  const windowMs = Number(env.RATE_LIMIT_WINDOW_SECONDS) * 1000
  const now = Date.now()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(Math.floor(now / windowMs) * windowMs + windowMs / 2)
})

afterEach(() => {
  vi.useRealTimers()
})

type Call = { method: string; path?: string; body?: unknown; key?: string }

// The units API of a company for the person with this session, with `limit` changes allowed.
function limitedApi(token: string, { slug, limit }: { slug: string; limit: number }) {
  const app = createApp({ parseEnv: parseCoreEnv, routes: coreApi, pages: [] })
  const bindings = Object.assign({}, env, { [LIMIT]: String(limit) })

  return ({ method, path = '', body, key = crypto.randomUUID() }: Call) =>
    app.request(
      `${ORIGIN}/api/t/${slug}/units${path}`,
      {
        method,
        headers: {
          'CF-Connecting-IP': newIp(),
          Cookie: `__Host-session=${token}`,
          Origin: ORIGIN,
          'Idempotency-Key': key,
          ...(body !== undefined && { 'Content-Type': 'application/json' }),
        },
        ...(body !== undefined && { body: JSON.stringify(body) }),
      },
      bindings,
    )
}

const markFrom = async (response: Response) =>
  (await response.json<{ previewMark: string }>()).previewMark

type Northwind = Awaited<ReturnType<typeof northwind>>

// Every kind of change, on units of the examples; Finanzas is off, so it can be reactivated.
const CHANGES: Record<string, (tree: Northwind['tree'], api: Api) => Call | Promise<Call>> = {
  create: (tree) => ({
    method: 'POST',
    body: { parentId: tree.sedeNorte.id, name: 'Almacén Este', kind: 'Área' },
  }),
  rename: (tree) => ({
    method: 'PATCH',
    path: `/${tree.almacenSur.id}`,
    body: { name: 'Almacén Sur 2' },
  }),
  'change the kind': (tree) => ({
    method: 'PATCH',
    path: `/${tree.almacenSur.id}`,
    body: { kind: 'Nave' },
  }),
  move: async (tree, api) => {
    const [path, parentId] = [`/${tree.almacenNorte.id}`, tree.sedeSur.id]
    const preview = await api({
      method: 'GET',
      path: `${path}/move-preview?parentId=${encodeURIComponent(parentId)}`,
    })

    return {
      method: 'POST',
      path: `${path}/move`,
      body: { parentId, previewMark: await markFrom(preview) },
    }
  },
  deactivate: async (tree, api) => {
    const path = `/${tree.sedeNorte.id}`
    const preview = await api({ method: 'GET', path: `${path}/deactivate-preview` })

    return {
      method: 'POST',
      path: `${path}/deactivate`,
      body: { previewMark: await markFrom(preview) },
    }
  },
  reactivate: (tree) => ({ method: 'POST', path: `/${tree.finanzas.id}/reactivate` }),
}

type Api = ReturnType<typeof limitedApi>

const renameTo = (id: string, name: string): Call => ({
  method: 'PATCH',
  path: `/${id}`,
  body: { name },
})

describe('the limit of changes of a structure', () => {
  for (const [what, change] of Object.entries(CHANGES))
    it(`@id:companies-75-11 at the limit passes, over it 429 with nothing changed: ${what}`, async () => {
      const { company, tree, luis, activation } = await northwind()
      expect((await activation.deactivate(tree.finanzas.id)).status).toBe(200)
      // Turning Finanzas off was the first change and the refused one the second: the third is at a limit of three.
      const over = limitedApi(luis.token, { slug: company.slug, limit: 1 })
      const at = limitedApi(luis.token, { slug: company.slug, limit: 3 })
      const before = { units: await shardUnits(company), entries: await unitEntries(company) }
      const call = await change(tree, over)

      const refused = await over(call)

      expect(Number(refused.headers.get('Retry-After'))).toBeGreaterThan(0)
      await expectProblem(refused, { status: 429, code: 'api.too_many_changes' })
      expect(await shardUnits(company)).toEqual(before.units)
      expect(await unitEntries(company)).toEqual(before.entries)

      expect((await at(call)).ok).toBe(true)
      expect(await unitEntries(company)).toHaveLength(before.entries.length + 1)
    })

  it('@id:companies-75-11 it is one for the whole company, and another company has its own', async () => {
    const [mine, other] = [await northwind(), await northwind()]
    const { company, tree, luis, owner } = mine
    const slug = company.slug
    const rename = renameTo(tree.almacenSur.id, 'Almacén Sur 2')

    expect((await limitedApi(luis.token, { slug, limit: 1 })(rename)).status).toBe(200)
    const again = renameTo(tree.almacenSur.id, 'Almacén Sur 3')
    expect((await limitedApi(owner.token, { slug, limit: 1 })(again)).status).toBe(429)

    const theirs = limitedApi(other.luis.token, { slug: other.company.slug, limit: 1 })
    expect((await theirs(renameTo(other.tree.almacenSur.id, 'Almacén Sur 2'))).status).toBe(200)
  })

  it('@id:companies-75-12 a refusal and a repeated creation do not count', async () => {
    const { company, tree, luis } = await northwind()
    const viewer = await addMember(company, { roles: [{ role: 'viewer' }], name: 'Bea' })
    const slug = company.slug
    const api = limitedApi(luis.token, { slug, limit: 2 })
    const create = { ...(await CHANGES.create?.(tree, api)), method: 'POST', key: newKey() }

    expect((await api(create)).status).toBe(201)
    for (let times = 0; times < 2; times++) expect((await api(create)).status).toBe(201)
    const rename = renameTo(tree.almacenSur.id, 'Almacén Sur 2')
    expect((await limitedApi(viewer.token, { slug, limit: 2 })(rename)).status).toBe(403)
    expect((await api(renameTo(tree.almacenNorte.id, 'Oficina Norte'))).status).toBe(409)

    expect((await api(rename)).status).toBe(200)
    expect((await api(renameTo(tree.almacenSur.id, 'Almacén Sur 3'))).status).toBe(429)
  })

  it('@id:companies-75-12 the values a unit already has do not count, and answer the same at the limit', async () => {
    const { company, tree, luis } = await northwind()
    const { id } = tree.almacenSur
    const api = limitedApi(luis.token, { slug: company.slug, limit: 1 })
    const same = { method: 'PATCH', path: `/${id}`, body: { name: 'Almacén Sur', kind: 'Área' } }

    for (let times = 0; times < 2; times++) expect((await api(same)).status).toBe(200)
    expect((await api(renameTo(id, 'Almacén Sur 2'))).status).toBe(200)
    expect((await api(renameTo(id, 'Almacén Sur 2'))).status).toBe(200)
    expect((await api(renameTo(id, 'Almacén Sur 3'))).status).toBe(429)
  })

  it('@id:companies-75-12 reactivating a unit under one that is off is refused and does not count', async () => {
    const { company, tree, luis, activation } = await northwind()
    expect((await activation.deactivate(tree.sedeNorte.id)).status).toBe(200)
    // Turning the branch off was the first change; one more fits.
    const api = limitedApi(luis.token, { slug: company.slug, limit: 2 })
    const reactivate = { method: 'POST', path: `/${tree.almacenNorte.id}/reactivate` }

    for (let times = 0; times < 2; times++)
      await expectProblem(await api(reactivate), {
        status: 409,
        code: 'companies.unit_inactive_parent',
      })
    expect((await api(renameTo(tree.almacenSur.id, 'Almacén Sur 2'))).status).toBe(200)
    expect((await api(renameTo(tree.almacenSur.id, 'Almacén Sur 3'))).status).toBe(429)
  })
})

const newKey = () => crypto.randomUUID()
