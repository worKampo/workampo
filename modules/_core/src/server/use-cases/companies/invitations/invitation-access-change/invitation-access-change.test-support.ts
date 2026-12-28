import { env } from 'cloudflare:workers'
import { accessesApi } from '../../members/access-change/access-change.test-support'
import type { Company } from '../../units/units.test-support'
import { invitedToNorthwind } from '../_shared/invitation-links.test-support'
import { type Caller, invitationsApi, type Limits } from '../_shared/invitations-api.test-support'

// Ticket #692: the accesses of an invitation through the API, each named by its unit, and what undoes a change.
export function invitationAccessesApi(caller: Caller, limits?: Limits) {
  const api = invitationsApi(caller, limits)

  return {
    ...api,
    // A fresh Idempotency-Key unless the caller passes one; `null` sends none.
    give: (
      id: string,
      {
        key = crypto.randomUUID(),
        ...body
      }: { unitId?: string; roleKey?: string; key?: string | null },
    ) => api.call({ method: 'POST', path: `/${id}/accesses`, body, key }),
    change: (id: string, { unitId, ...body }: { unitId: string; roleKey?: string }) =>
      api.call({ method: 'PATCH', path: `/${id}/accesses/${unitId}`, body }),
    remove: (id: string, unitId: string) =>
      api.call({ method: 'POST', path: `/${id}/accesses/${unitId}/remove` }),
    undo: accessesApi(caller.token, caller.company).undo,
  }
}

// The role an invitation gives on each unit, by its id.
async function invitedRoles(company: Company, id: string) {
  const { results } = await env.DB_SHARD_1.prepare(
    'SELECT unit_id, role_key FROM core_invitation_access WHERE tenant_id = ? AND invitation_id = ?',
  )
    .bind(company.id, id)
    .all<{ unit_id: string; role_key: string }>()

  return Object.fromEntries(results.map(({ unit_id, role_key }) => [unit_id, role_key]))
}

// An invitation that starts as a member in Almacén Norte, and who may or may not change it.
export async function example() {
  const base = await invitedToNorthwind()
  const { company, bea, luis, invitation, asOwnerToken } = base
  const { id } = invitation

  return {
    ...base,
    id,
    ownerId: base.owner.userId,
    owner: invitationAccessesApi(asOwnerToken),
    asBea: invitationAccessesApi({ token: bea.token, company }),
    asLuis: invitationAccessesApi({ token: luis.token, company }),
    roles: () => invitedRoles(company, id),
  }
}
