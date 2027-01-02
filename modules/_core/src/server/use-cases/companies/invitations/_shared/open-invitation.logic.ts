import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { checkInvitationAccess } from '#domain/companies/invitations/invitation-access/invitation-access'
import { branchesOf } from '#domain/companies/permissions/can/can'
import { pathIds } from '#domain/companies/units/unit-tree/unit-tree'
import { coreModule } from '#module'
import {
  type ChangeLimit,
  countChange,
} from '../../../_shared/rate-limit/company-change/company-change'
import { type InvitationRef, invitationRepo } from '../../_repo/invitations/invitation.d1.repo'
import { CompaniesError } from '../../errors'
import { type InvitationReader, invitationViews } from './invitation-view.logic'

// What changed between the read and the write (a unit moved, someone else renewed or cancelled) is read once more.
const ATTEMPTS = 2

// An invitation nobody accepted nor cancelled, as the caller may see it. One of another company, or outside the caller's
// branches, is the same 404 as one that never was.
export async function openInvitation(
  env: GlobalDbEnv,
  { reader, ref }: { reader: InvitationReader; ref: InvitationRef },
) {
  const { company, permissions } = reader
  if (branchesOf(permissions, coreModule.actions['core.members.view']).length === 0)
    throw new CompaniesError('companies.forbidden')
  const repo = await invitationRepo(env, company.shardId)
  const stored = await repo.find({ tenantId: company.tenantId, ...ref })
  const [row] = stored.rows
  const [view] = invitationViews(stored, reader)
  if (row?.status !== 'pending' || !view) throw new CompaniesError('companies.not_found')

  return { repo, row, view, accesses: stored.accesses }
}

// The same, for whoever may change it: only who could invite that person to every one of its units, with those roles.
async function invitationToChange(
  env: GlobalDbEnv,
  { reader, id }: { reader: InvitationReader; id: string },
) {
  const open = await openInvitation(env, { reader, ref: { by: 'id', value: id } })
  for (const { roleKey, unitPath } of open.accesses) {
    const verdict = checkInvitationAccess(reader.permissions, { roleKey, unitPath })
    if (!verdict.ok) throw new CompaniesError(verdict.code)
  }

  return { ...open, above: open.accesses.flatMap(({ unitPath }) => pathIds(unitPath)) }
}

type InvitationToChange = Awaited<ReturnType<typeof invitationToChange>>

// Changes an open invitation with `write`, which says whether it wrote; `check` refuses before. It counts as one
// change of the company in its `area`, however many times it is read.
export async function changeInvitation(
  env: GlobalDbEnv,
  {
    reader,
    id,
    area,
    limit,
    check,
    write,
  }: {
    reader: InvitationReader
    id: string
    area: 'invitations' | 'invitation_cancels'
    limit: ChangeLimit
    check?: (row: InvitationToChange['row']) => void | Promise<void>
    write: (invitation: InvitationToChange) => Promise<boolean>
  },
) {
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const invitation = await invitationToChange(env, { reader, id })
    await check?.(invitation.row)
    if (attempt === 0) await countChange(env, { tenantId: reader.company.tenantId, area, limit })
    if (await write(invitation)) return
  }
  throw new CompaniesError('companies.not_found')
}
