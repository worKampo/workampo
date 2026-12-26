import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import type { AuditActor } from '../../../_shared/_repo/audit-event.d1.repo'
import type { ChangeLimit } from '../../../_shared/rate-limit/company-change/company-change'
import type { InvitationReader } from '../_shared/invitation-view.logic'
import { changeInvitation } from '../_shared/open-invitation.logic'

// Closes an open invitation, expired or not: its link stops working and the person can be invited again. It has a
// counter of its own, so no number of renewals keeps anybody from taking a link back.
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
  const at = new Date().toISOString()
  await changeInvitation(env, {
    reader,
    id,
    area: 'invitation_cancels',
    limit,
    write: ({ repo, accesses, above }) => repo.cancel({ tenantId, id, accesses, above, by, at }),
  })
}
