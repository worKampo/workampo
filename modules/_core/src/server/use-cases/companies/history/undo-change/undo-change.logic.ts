import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import type { AuditChange } from '#domain/_shared/audit-entry/audit-entry'
import type { UndoableKey } from '#domain/_shared/audit-event/audit-event'
import { holdsAnywhere, type MemberPermissions } from '#domain/companies/permissions/can/can'
import { type coreAuditEvents, coreModule } from '#module'
import type { PastChange } from '../../../_shared/_repo/audit-event.d1.repo'
import { pastChangeRepo } from '../../_repo/history/past-change.d1.repo'
import { invitationAccessWritesRepo } from '../../_repo/invitations/invitation-access-writes.d1.repo'
import { CompaniesError } from '../../errors'
import { undoInvitationAccessChange } from '../../invitations/invitation-access-change/invitation-access-change.undo.logic'
import { undoAccessChange } from '../../members/access-change/access-change.undo.logic'
import { type UpdateUnit, writeUnit } from '../../units/update-unit/update-unit.logic'

type Asked = Omit<UpdateUnit, 'input'>
type Change = PastChange & { changes: AuditChange[]; unitId: string | null }
type Undo = (
  env: GlobalDbEnv,
  asked: { by: Omit<Asked, 'id'>; change: Change },
) => Promise<{ id: string }[]>

const unitField =
  (field: 'name' | 'kind'): Undo =>
  (env, { by, change }) => {
    const { before = null, after = null } =
      change.changes.find((value) => value.field === field) ?? {}
    // An entry with nothing before it has nothing to go back to.
    if (before === null) throw notUndoable(by.permissions)

    return writeUnit(env, {
      ...by,
      id: change.targetId,
      input: { [field]: before },
      undoes: { ...change, after },
    })
  }

// The entry says «member» of someone only invited too: its id is then the invitation's.
const access: Undo = async (env, { by: { by, ...caller }, change }) => {
  const { tenantId, shardId } = caller.company
  const invitations = await invitationAccessWritesRepo(env, shardId)
  const isInvited = await invitations.isInvitation({ tenantId, id: change.targetId })
  const undo = isInvited ? undoInvitationAccessChange : undoAccessChange

  return undo(env, { company: { ...caller, ...by }, change })
}

// What undoes each change: the same edit that makes it, with the value it replaced. One for each event that says it can
// be undone (module.ts), no more and no fewer.
const UNDO: Record<UndoableKey<typeof coreAuditEvents>, Undo> = {
  'core.members.access_given': access,
  'core.members.access_changed': access,
  'core.members.access_removed': access,
  'core.units.renamed': unitField('name'),
  'core.units.kind_changed': unitField('kind'),
}

// Puts back the value a change replaced: the toast after a save, the history and, later, the mobile app ask for it here.
// It takes no leave to see the history, only to edit that datum. The id of the entry it leaves.
export async function undoChange(env: GlobalDbEnv, { id, ...by }: Asked) {
  const { tenantId, shardId } = by.company
  const change = await (await pastChangeRepo(env, shardId)).find({ tenantId, id })
  if (!change) throw new CompaniesError('companies.not_found')
  const undo = Object.hasOwn(UNDO, change.action) && UNDO[change.action as keyof typeof UNDO]
  if (!undo) throw notUndoable(by.permissions)
  const [entry] = await undo(env, { by, change })
  if (!entry) throw new CompaniesError('companies.change_superseded')

  return { id: entry.id }
}

// Only whoever sees the history is told that the change is there and cannot be undone; for the rest it is not there.
const notUndoable = (permissions: MemberPermissions) =>
  new CompaniesError(
    holdsAnywhere(permissions, coreModule.actions['core.history.view'])
      ? 'companies.change_not_undoable'
      : 'companies.not_found',
  )
