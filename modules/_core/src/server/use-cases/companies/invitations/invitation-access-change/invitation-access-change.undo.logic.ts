import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { type AccessUndo, pastAccess } from '../../members/access-change/access-change.undo.logic'
import { changeInvitationAccess } from './invitation-access-change.logic'

// Puts back the role an invitation gave in a unit before a change (none, if it was given), by the same rules as changing
// it by hand. Once the invitation is not pending it is too late: it has changed since.
export function undoInvitationAccessChange(env: GlobalDbEnv, { company, change }: AccessUndo) {
  const { before, unitId, undoes } = pastAccess(change)
  const kind = undoes.after === null ? 'give' : 'change'

  return changeInvitationAccess(env, {
    company,
    invitationId: change.targetId,
    unitId,
    change: before === null ? { kind: 'remove' } : { kind, roleKey: before },
    undoes,
  })
}
