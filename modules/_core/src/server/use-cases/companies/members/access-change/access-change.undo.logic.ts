import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import type { AuditChange } from '#domain/_shared/audit-entry/audit-entry'
import type { PastChange } from '../../../_shared/_repo/audit-event.d1.repo'
import { ACCESS_ACTIONS } from '../../_repo/members/assignment-writes.d1.repo'
import { CompaniesError } from '../../errors'
import { changeAccess } from '../change-access/change-access.logic'
import { giveAccess } from '../give-access/give-access.logic'
import { removeAccess } from '../remove-access/remove-access.logic'
import type { Caller } from './access-change.logic'
import { memberToChange } from './access-change.person.logic'

// Puts back the role a person had in a unit before a change (none, if it was given), as anyone who may do it by hand
// would: the same rules, and the same last access that is not removed.
export async function undoAccessChange(
  env: GlobalDbEnv,
  {
    company,
    change,
  }: { company: Caller; change: PastChange & { changes: AuditChange[]; unitId: string | null } },
) {
  const { id, action, targetId, unitId, changes } = change
  const role = changes.find(({ field }) => field === 'role')
  if (!role || unitId === null) throw new CompaniesError('companies.not_found')
  const { before, after } = role
  const memberId = await memberToChange(env, { company, personId: targetId })
  const inUnit = { unitId, actions: ACCESS_ACTIONS }
  const asked = { company, memberId, unitId, undoes: { id, action, targetId, inUnit, after } }

  if (before === null) return removeAccess(env, asked)
  const giveBack = after === null ? giveAccess : changeAccess

  return giveBack(env, { ...asked, roleKey: before })
}
