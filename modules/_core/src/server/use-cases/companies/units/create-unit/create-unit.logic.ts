import { sha256Hex } from '@workampo/server/crypto/sha256-hex'
import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { fits } from '#domain/_shared/platform-setting/platform-setting'
import type { MemberPermissions } from '#domain/companies/permissions/can/can'
import { kindFits, kindOf } from '#domain/companies/units/unit-kind/unit-kind'
import {
  isNameTaken,
  parseUnitKind,
  parseUnitName,
} from '#domain/companies/units/unit-name/unit-name'
import type { AuditActor } from '../../../_shared/_repo/audit-event.d1.repo'
import {
  type ChangeLimit,
  countChange,
} from '../../../_shared/rate-limit/company-change/company-change'
import { unitCreationRepo } from '../../_repo/units/unit-creation.d1.repo'
import { unitTreeRepo } from '../../_repo/units/unit-tree.d1.repo'
import { placesUsage } from '../../_shared/company-usage'
import { CompaniesError } from '../../errors'
import { rowIn } from '../units.unit-rows.logic'
import {
  type Company,
  callerScope,
  found,
  manageInside,
  named,
  now,
  textOf,
} from '../units.unit-scope.logic'

// A parent that moves between the read and the insert is read once more; one that went off is refused.
const ATTEMPTS = 2

export type CreateUnitInput = { parentId: string; name: string; kind: string }

// A new active unit inside `parentId`, with its code. Only whoever manages inside the parent, never
// inside an inactive unit, never with a sibling's name nor a core type that cannot go there (ADR-0072), nor over the places the
// company may have (#827). Idempotent by (company, key) for the person who
// sent it (ADR-0056): a retry with the same body gets the unit the key created, even one renamed or moved
// since; another body, or the same key from someone else, is a conflict and never their unit.
export async function createUnit(
  env: GlobalDbEnv,
  {
    company,
    permissions,
    by,
    limit,
    idempotencyKey,
    input,
  }: {
    company: Company
    permissions: MemberPermissions
    by: AuditActor
    limit: ChangeLimit
    idempotencyKey: string
    input: CreateUnitInput
  },
) {
  const name = textOf(parseUnitName(input.name))
  // The request is the text that was sent, never how its type is stored, so a retry outlives a deploy.
  const sentKind = textOf(parseUnitKind(input.kind))
  const kind = kindOf(sentKind)
  const bodyHash = await sha256Hex(JSON.stringify([by.userId, input.parentId, name, sentKind]))
  const { tenantId, shardId } = company
  const tree = await unitTreeRepo(env, shardId)
  const scope = callerScope(permissions)

  // The unit this key created, if any, as the answer. Read before the caller's own check, a replay
  // answers only while the caller can still create in its parent: a removed access counts at once.
  const replayOf = (
    stored: { id: string; bodyHash: string | null } | undefined,
    parent?: { path: string },
  ) => {
    if (!stored) return undefined
    if (stored.bodyHash !== bodyHash) throw new CompaniesError('companies.idempotency_mismatch')
    if (parent) scope.require(manageInside(parent.path))

    return rowIn(env, { company, scope, id: stored.id })
  }
  const replay = async () => replayOf(await tree.createdWith({ tenantId, idempotencyKey }))
  // The same request sent twice at once lost the race to itself: it answers with the unit the other
  // one created, not with the name or the parent it now finds taken.
  const refuse = async (
    code:
      | 'companies.places_limit'
      | 'companies.unit_inactive_parent'
      | 'companies.unit_kind_misplaced'
      | 'companies.unit_name_taken',
  ) => {
    const stored = await replay()
    if (stored) return stored
    throw new CompaniesError(code)
  }

  // The first read is one batch; a parent that moved is read again on its own.
  const first = await tree.placeIn({ tenantId, idempotencyKey, parentId: input.parentId })
  const stored = await replayOf(first.stored, first.parent)
  if (stored) return stored
  const placeOf = async () => {
    const parent = found(await tree.find({ tenantId, id: input.parentId }))

    return { parent, siblings: await tree.children({ tenantId, parentId: parent.id }) }
  }

  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const { parent, siblings } =
      attempt === 0 ? { parent: found(first.parent), siblings: first.siblings } : await placeOf()
    scope.require(manageInside(parent.path))
    if (!parent.isActive) return refuse('companies.unit_inactive_parent')
    if (!kindFits(kind, { isRoot: parent.parentId === null, kind: parent.kind }))
      return refuse('companies.unit_kind_misplaced')
    if (isNameTaken(name, { siblings: named(siblings) })) return refuse('companies.unit_name_taken')
    if (attempt === 0) {
      if (!fits(await placesUsage(env, company))) return refuse('companies.places_limit')
      await countChange(env, { tenantId, area: 'units', limit })
    }

    const created = await (await unitCreationRepo(env, shardId)).create({
      tenantId,
      parent,
      name,
      kind,
      at: now(),
      by,
      request: { idempotencyKey, bodyHash },
    })
    if (created.ok) return rowIn(env, { company, scope, id: created.unit.id })
    if (created.reason === 'name') return refuse('companies.unit_name_taken')
    // The other request took the key, and its unit is the answer; or the parent moved, and it is read again.
    const replayed = await replay()
    if (replayed) return replayed
  }

  return refuse('companies.unit_inactive_parent')
}
