import { sha256Hex } from '@workampo/server/crypto/sha256-hex'
import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { newAltKey } from '#domain/_shared/alt-key/alt-key'
import { fits, roomIn } from '#domain/_shared/platform-setting/platform-setting'
import { checkInvitationAccess } from '#domain/companies/invitations/invitation-access/invitation-access'
import { invitationExpiry } from '#domain/companies/invitations/invitation-expiry/invitation-expiry'
import { branchesOf } from '#domain/companies/permissions/can/can'
import { coreModule } from '#module'
import type { AuditActor } from '../../../_shared/_repo/audit-event.d1.repo'
import {
  type ChangeLimit,
  countChange,
} from '../../../_shared/rate-limit/company-change/company-change'
import { windowStart } from '../../../_shared/rate-limit/window/window'
import { invitationRepo } from '../../_repo/invitations/invitation.d1.repo'
import { invitationCreationRepo } from '../../_repo/invitations/invitation-creation.d1.repo'
import { peopleUsage } from '../../_shared/company-usage'
import { CompaniesError } from '../../errors'
import { newInvitationToken } from '../_shared/invitation-link.logic'
import { type InvitationReader, invitationViews } from '../_shared/invitation-view.logic'

// What changed between the read and the write (a unit moved, someone else invited the same person) is read once more,
// and a code another invitation holds is drawn again.
const ATTEMPTS = 2

export type InvitationItem = { email: string; roleKey: string; unitId: string }

type Refusal = 'companies.already_member' | 'companies.member_leaving' | 'companies.already_invited'

// Invites people to the company, all or none, each with a role on a unit and a link of their own. Only where the caller
// manages people and with roles they hold there; never someone in the company, still leaving it or already invited.
// Idempotent by (company, key) for the person who sent it (ADR-0056). The limit is the common one of a company's
// changes, counting the people invited, not the requests, on the rows of the table: apart from the counters that
// renewing and cancelling spend. A request refused for its emails counts too, in a counter of its own.
// The people the company may have is another limit: if not everyone fits, nobody is invited (#827).
export async function createInvitations(
  env: GlobalDbEnv,
  {
    reader,
    by,
    limit,
    idempotencyKey,
    items,
  }: {
    reader: InvitationReader
    by: AuditActor
    limit: ChangeLimit
    idempotencyKey: string
    items: readonly InvitationItem[]
  },
) {
  const { company, permissions } = reader
  const { tenantId, shardId } = company
  if (branchesOf(permissions, coreModule.actions['core.members.invite']).length === 0)
    throw new CompaniesError('companies.forbidden')
  const emails = items.map(({ email }) => email)
  const bodyHash = await sha256Hex(
    JSON.stringify([
      by.userId,
      ...items.map(({ email, roleKey, unitId }) => [email, roleKey, unitId]),
    ]),
  )
  const invitations = await invitationRepo(env, shardId)
  const creation = await invitationCreationRepo(env, shardId)

  // The invitations this key created, as they are now, in the order sent; only while the caller may still invite to
  // each of their units, all of them still on.
  const created = async () => {
    const stored = await invitations.find({ tenantId, by: 'idempotencyKey', value: idempotencyKey })
    if (stored.rows.length === 0) return undefined
    if (stored.rows.some((row) => row.bodyHash !== bodyHash))
      throw new CompaniesError('companies.idempotency_mismatch')
    for (const { roleKey, unitPath, unitIsActive } of stored.accesses) {
      if (!unitIsActive) throw new CompaniesError('companies.not_found')
      allow({ roleKey, unitPath })
    }
    const views = invitationViews(stored, reader)

    return views.sort((a, b) => emails.indexOf(a.email) - emails.indexOf(b.email))
  }
  const allow = (asked: { roleKey: string; unitPath: string }) => {
    const verdict = checkInvitationAccess(permissions, asked)
    if (!verdict.ok) throw new CompaniesError(verdict.code)

    return verdict.roleKey
  }

  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const replay = await created()
    if (replay) return replay
    const at = new Date()
    const since = windowStart(at, limit.windowSeconds).toISOString()
    const unitIds = items.map(({ unitId }) => unitId)
    const found = await creation.check({ tenantId, unitIds, emails, since })
    const nextAltKey = differentAltKeys()
    const people = items.map(({ email, roleKey, unitId }) => {
      const unit = found.places.find(({ id, isActive }) => id === unitId && isActive)
      if (!unit) throw new CompaniesError('companies.not_found')

      return {
        altKey: nextAltKey(),
        email,
        token: newInvitationToken(tenantId),
        roleKey: allow({ roleKey, unitPath: unit.path }),
        unit: { id: unit.id, path: unit.path },
      }
    })
    // Before the emails: over the limit, the answer is the same whoever is asked for.
    if (found.recent + items.length > limit.perCompany)
      throw new CompaniesError('companies.too_many_invitations')
    const usage = await peopleUsage(env, { company, at })
    if (!fits(usage, items.length)) {
      // The same request sent twice at once may have filled it itself.
      const twin = await created()
      if (twin) return twin
      throw new CompaniesError('companies.people_limit', {
        fields: { left: String(roomIn(usage)) },
      })
    }
    const refusal = refusalOf(emails, found)
    if (refusal) {
      await countChange(env, { tenantId, area: 'invitation_refusals', limit })
      throw refusal
    }
    await creation.create({
      tenantId,
      items: people,
      expiresAt: invitationExpiry(at),
      limit: { perCompany: limit.perCompany, since, maxPeople: usage.max },
      request: { idempotencyKey, bodyHash },
      by,
      at: at.toISOString(),
    })
  }

  const written = await created()
  if (!written) throw new CompaniesError('companies.not_found')

  return written
}

// Draws the codes of one request, never the same twice.
function differentAltKeys() {
  const drawn = new Set<string>()

  return () => {
    let altKey = newAltKey()
    while (drawn.has(altKey)) altKey = newAltKey()
    drawn.add(altKey)

    return altKey
  }
}

// The 409 that says which emails cannot be invited and why.
function refusalOf(
  emails: readonly string[],
  {
    people,
    invited,
  }: {
    people: readonly { email: string; status: string }[]
    invited: readonly { email: string }[]
  },
) {
  const codeOf = (email: string): Refusal | undefined => {
    const person = people.find((row) => row.email === email)
    if (person)
      return person.status === 'leaving' ? 'companies.member_leaving' : 'companies.already_member'

    return invited.some((row) => row.email === email) ? 'companies.already_invited' : undefined
  }
  const errors = emails.flatMap((email, index) => {
    const code = codeOf(email)

    return code ? [{ pointer: `/items/${index}/email`, code }] : []
  })
  const [first] = errors

  return first && new CompaniesError(first.code, { errors })
}
