import { env, exports } from 'cloudflare:workers'
import { newIp } from '@workampo/server/testing/api-requests'
import { expect } from 'vitest'
import { ORIGIN } from '../../creation/create-company/create-company.test-support'
import { entriesOf } from '../../history/history.test-support'
import type { Company } from '../../units/units.test-support'
import { accessesOf } from '../_shared/members.test-support'

// Ticket #413: the accesses of a person through the API, as the record of Equipo asks for them.

export type Change = { id: string; action: string }

type Sent = { method: string; path: string; body?: unknown; key?: string }

// Who asks (their session) and in which company.
export function accessesApi(token: string, company: Company) {
  const call = ({ method, path, body, key }: Sent) =>
    exports.default.fetch(`${ORIGIN}/api/t/${company.slug}${path}`, {
      method,
      headers: {
        'CF-Connecting-IP': newIp(),
        Cookie: `__Host-session=${token}`,
        Origin: ORIGIN,
        ...(key !== undefined && { 'Idempotency-Key': key }),
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
      },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    })

  return {
    give: (userId: string, body: { unitId?: string; roleKey?: string }) =>
      call({
        method: 'POST',
        path: `/people/${userId}/accesses`,
        body,
        key: crypto.randomUUID(),
      }),
    giveWithoutKey: (userId: string, body: { unitId: string; roleKey: string }) =>
      call({ method: 'POST', path: `/people/${userId}/accesses`, body }),
    change: (userId: string, { unitId, ...body }: { unitId: string; roleKey?: string }) =>
      call({ method: 'PATCH', path: `/people/${userId}/accesses/${unitId}`, body }),
    remove: (userId: string, unitId: string) =>
      call({ method: 'POST', path: `/people/${userId}/accesses/${unitId}/remove` }),
    undo: (id: string) => call({ method: 'POST', path: `/history/${id}/undo` }),
    record: (id: string) => call({ method: 'GET', path: `/history/${id}` }),
  }
}

// The id of the only entry a change that went well left in the history.
export async function entryOf(answer: Response | Promise<Response>) {
  const response = await answer
  expect(response.ok, String(response.status)).toBe(true)
  const { changes } = await response.json<{ changes: Change[] }>()
  expect(changes).toHaveLength(1)

  return (changes[0] as Change).id
}

// The role a person has on each unit, by its id.
export const rolesOf = async (company: Company, { memberId }: { memberId: string }) =>
  Object.fromEntries(
    (await accessesOf(company, memberId)).map(({ unit_id, role_key }) => [unit_id, role_key]),
  )

// The entries of accesses of the company, in the order they were written.
export async function accessEntries(company: Company) {
  const { results } = await env.DB_SHARD_1.prepare(
    "SELECT id, undoes_id FROM core_audit_events WHERE tenant_id = ? AND action LIKE 'core.members.access_%' ORDER BY rowid",
  )
    .bind(company.id)
    .all<{ id: string; undoes_id: string | null }>()
  const entries = await entriesOf(company.id)

  return results.map(({ id, undoes_id: undoesId }) => {
    const entry = entries.find((one) => one.id === id)
    if (!entry) throw new Error(`no entry ${id}`)

    return { ...entry, undoesId }
  })
}
