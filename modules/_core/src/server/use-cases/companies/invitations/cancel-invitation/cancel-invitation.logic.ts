import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import type { AuditActor } from '../../../_shared/_repo/audit-event.d1.repo'
import {
  type ChangeLimit,
  countChange,
} from '../../../_shared/rate-limit/company-change/company-change'
import { CompaniesError } from '../../errors'
import type { InvitationReader } from '../_shared/invitation-view.logic'
import { invitationToChange } from '../_shared/open-invitation.logic'

// Closes an open invitation, expired or not: its link stops working and the person can be invited again.
export async function cancelInvitation(
  env: GlobalDbEnv,
  {
    reader,
    by,
    limit,
    id,
  }: { reader: InvitationReader; by: AuditActor; limit: ChangeLimit; id: string },
) {
  const { tenantId } = reader.company
  const { repo, accesses, above } = await invitationToChange(env, { reader, id })
  await countChange(env, { tenantId, area: 'invitations', limit })
  const at = new Date().toISOString()
  if (!(await repo.cancel({ tenantId, id, accesses, above, by, at })))
    throw new CompaniesError('companies.not_found')
}
