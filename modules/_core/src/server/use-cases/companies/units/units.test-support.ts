import { env, exports } from 'cloudflare:workers'
import { newEmail, newIp } from '@workampo/server/testing/api-requests'
import { expect } from 'vitest'
import { nameKey } from '#domain/companies/units/unit-name/unit-name'
import {
  newSession,
  newSlug,
  ORIGIN,
  post,
  valid,
} from '../creation/create-company/create-company.test-support'
import { markOf } from './units.preview-mark.test-support'
import type { Person as AccessPerson } from './units.unit-people.logic'

export type { AccessPerson }

// Ticket #73: the units API (`/api/t/:slug/units`) as a browser calls it, and the shard rows its tests start
// from. Units and the roles on them are written straight into the shard: no screen gives roles yet.

const AT = '2026-12-20T00:00:00.000Z'

export type Company = { id: string; slug: string; name: string }
export type Unit = { id: string; path: string }
export type Person = { token: string; userId: string; memberId: string }

export type UnitRow = {
  id: string
  parentId: string | null
  name: string
  kind: string
  code: string | null
  isActive: boolean
  isRoot: boolean
  version: number
  people?: number
  admins?: { name: string }[]
  hasAdmin?: boolean
  manage: boolean
  manageInside: boolean
}

export type UnitsPage = {
  items: UnitRow[]
  total: number
  counts: { active: number; noAdmin: number; off: number; all: number }
  kinds: string[]
  scope: { manageAnywhere: boolean; branch: { id: string; name: string } | null }
}

export type UnitAccess = {
  here: AccessPerson[]
  above: { person: AccessPerson; via: { id: string; name: string }; isSeen: boolean }[]
}

// A new account that creates a company and owns it.
export async function ownCompany(name = valid.name) {
  const session = await newSession()
  const response = await post(session.token, { body: { ...valid, name, slug: newSlug() } })
  expect(response.status).toBe(201)
  const company = await response.json<Company>()

  return { owner: session, company }
}

export const rootOf = (company: Company): Unit => ({ id: company.id, path: `${company.id}/` })

export async function insertUnit(
  company: Company,
  {
    name,
    kind,
    parent,
    isActive = true,
  }: { name: string; kind: string; parent: Unit; isActive?: boolean },
): Promise<Unit> {
  const id = crypto.randomUUID()
  const path = `${parent.path}${id}/`
  const unit = [id, company.id, parent.id, name, nameKey(name), kind, path]
  await env.DB_SHARD_1.prepare(
    "INSERT INTO core_unit (id, tenant_id, parent_id, name, name_key, kind, path, attributes, is_active, created_at, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, '{}', ?, ?, ?, ?)",
  )
    .bind(...unit, isActive ? 1 : 0, AT, AT, company.id)
    .run()

  return { id, path }
}

// The company of the examples: Sede Norte (Almacén Norte, Oficina Norte), Sede Sur (Almacén Sur) and Finanzas.
export async function seedNorthwind(company: Company) {
  const root = rootOf(company)
  const sedeNorte = await insertUnit(company, { name: 'Sede Norte', kind: 'Sede', parent: root })
  const almacenNorte = await insertUnit(company, {
    name: 'Almacén Norte',
    kind: 'Área',
    parent: sedeNorte,
  })
  const oficinaNorte = await insertUnit(company, {
    name: 'Oficina Norte',
    kind: 'Área',
    parent: sedeNorte,
  })
  const sedeSur = await insertUnit(company, { name: 'Sede Sur', kind: 'Sede', parent: root })
  const almacenSur = await insertUnit(company, {
    name: 'Almacén Sur',
    kind: 'Área',
    parent: sedeSur,
  })
  const finanzas = await insertUnit(company, { name: 'Finanzas', kind: 'Equipo', parent: root })

  return { root, sedeNorte, almacenNorte, oficinaNorte, sedeSur, almacenSur, finanzas }
}

// Another person in the company, named `name`, with these roles on these units (the root when none is given).
export async function addMember(
  company: Company,
  { roles, name = 'Bea' }: { roles: { role: string; unitId?: string }[]; name?: string },
): Promise<Person> {
  const person = await newSession()
  const memberId = crypto.randomUUID()
  await env.DB_GLOBAL.prepare(
    "INSERT INTO core_user_membership (id, tenant_id, user_id, status, main_role, created_at, updated_at, updated_by) VALUES (?, ?, ?, 'active', NULL, ?, ?, ?)",
  )
    .bind(memberId, company.id, person.userId, AT, AT, person.userId)
    .run()
  await env.DB_SHARD_1.prepare(
    "INSERT INTO core_member (id, tenant_id, user_id, status, name, email, avatar_key, alt_key, copied_at, created_at, updated_at, updated_by) VALUES (?, ?, ?, 'active', ?, ?, NULL, NULL, ?, ?, ?, ?)",
  )
    .bind(memberId, company.id, person.userId, name, newEmail(), AT, AT, AT, person.userId)
    .run()
  for (const { role, unitId = company.id } of roles)
    await env.DB_SHARD_1.prepare(
      'INSERT INTO core_member_access (id, tenant_id, member_id, role_key, unit_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    )
      .bind(crypto.randomUUID(), company.id, memberId, role, unitId, AT)
      .run()

  return { ...person, memberId }
}

export function unitsApi(token: string, slug: string) {
  const call = ({
    method = 'GET',
    path = '',
    body,
    key,
  }: {
    method?: string
    path?: string
    body?: unknown
    key?: string
  }) =>
    exports.default.fetch(`${ORIGIN}/api/t/${slug}/units${path}`, {
      method,
      headers: {
        'CF-Connecting-IP': newIp(),
        Cookie: `__Host-session=${token}`,
        ...(key !== undefined && { 'Idempotency-Key': key }),
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
      },
      ...(body !== undefined && { body: typeof body === 'string' ? body : JSON.stringify(body) }),
    })
  const previewOf = (id: string, parentId: string) =>
    call({ path: `/${id}/move-preview?parentId=${encodeURIComponent(parentId)}` })

  const moveWith = (id: string, body: unknown) =>
    call({ method: 'POST', path: `/${id}/move`, body })

  return {
    list: () => call({}),
    readLimit: () => call({ path: '/limit' }),
    // A fresh Idempotency-Key unless the caller passes one; `null` sends none.
    create: (body: unknown, key: string | null = crypto.randomUUID()) =>
      call({ method: 'POST', body, ...(key !== null && { key }) }),
    update: (id: string, body: unknown) => call({ method: 'PATCH', path: `/${id}`, body }),
    // Confirms what its preview shows, as the dialog does (see `markOf`); `moveWith` sends the body as it comes.
    move: async (id: string, parentId: string) =>
      moveWith(id, { parentId, previewMark: await markOf(previewOf(id, parentId)) }),
    moveWith,
    preview: previewOf,
    access: (id: string) => call({ path: `/${id}/access` }),
  }
}

export async function page(token: string, slug: string) {
  const response = await unitsApi(token, slug).list()
  expect(response.status).toBe(200)

  return response.json<UnitsPage>()
}

export function rowNamed(units: UnitsPage, name: string) {
  const row = units.items.find((item) => item.name === name)
  if (!row) throw new Error(`no unit named ${name}`)

  return row
}
