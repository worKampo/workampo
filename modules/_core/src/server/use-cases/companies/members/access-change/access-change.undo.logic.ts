import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import type { AuditChange } from '#domain/_shared/audit-entry/audit-entry'
import type { PastChange } from '../../../_shared/_repo/audit-event.d1.repo'
import { ACCESS_ACTIONS } from '../../_repo/members/member-access-writes.d1.repo'
import { CompaniesError } from '../../errors'
import { changeAccess } from '../change-access/change-access.logic'
import { giveAccess } from '../give-access/give-access.logic'
import { removeAccess } from '../remove-access/remove-access.logic'
import type { Caller } from './access-change.logic'
import { memberToChange } from './access-change.person.logic'

export type AccessUndo = {
  company: Caller
  change: PastChange & { changes: AuditChange[]; unitId: string | null }
}

// What a past change of an access, a person's or an invitation's, has to be to undo it: where it was, the role before it
// and, as `undoes`, the role it left.
export function pastAccess({ id, action, targetId, unitId, changes }: AccessUndo['change']) {
  const role = changes.find(({ field }) => field === 'role')
  if (!role || unitId === null) throw new CompaniesError('companies.not_found')
  const { before, after } = role
  const inUnit = { unitId, actions: ACCESS_ACTIONS }

  return { unitId, before, undoes: { id, action, targetId, inUnit, after } }
}

// Puts back the role a person had in a unit before a change (none, if it was given), as anyone who may do it by hand
// would: the same rules, and the same last access that is not removed.
export async function undoAccessChange(env: GlobalDbEnv, { company, change }: AccessUndo) {
  const { before, ...past } = pastAccess(change)
  const memberId = await memberToChange(env, { company, personId: change.targetId })
  const asked = { company, memberId, ...past }

  if (before === null) return removeAccess(env, asked)
  const giveBack = past.undoes.after === null ? giveAccess : changeAccess

  return giveBack(env, { ...asked, roleKey: before })
}
