import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { pathIds } from '#domain/companies/units/unit-tree/unit-tree'
import {
  type InvitedAccess,
  invitationLinkRepo,
} from '../../_repo/invitations/invitation-link.d1.repo'

// The accesses of an invitation as the person invited reads them: each with the names from the company's first level
// down to its unit, and none for the whole company.
export async function invitedAccessViews(
  env: GlobalDbEnv,
  {
    company,
    accesses,
  }: { company: { tenantId: string; shardId: string }; accesses: readonly InvitedAccess[] },
) {
  const below = accesses.map(({ roleKey, unitPath }) => ({
    roleKey,
    ids: pathIds(unitPath).slice(1),
  }))
  const names = await (await invitationLinkRepo(env, company.shardId)).unitNames({
    tenantId: company.tenantId,
    ids: [...new Set(below.flatMap(({ ids }) => ids))],
  })

  return below.map(({ roleKey, ids }) => ({
    roleKey,
    unitNames: ids.map((id) => names.get(id) ?? ''),
  }))
}
