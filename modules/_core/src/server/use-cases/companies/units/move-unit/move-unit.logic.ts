import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import type { AuditConsequence } from '#domain/_shared/audit-entry/audit-entry'
import type { MemberPermissions } from '#domain/companies/permissions/can/can'
import { moveDiff } from '#domain/companies/units/unit-access/unit-access'
import { isNameTaken } from '#domain/companies/units/unit-name/unit-name'
import {
  checkMove,
  isInside,
  type MoveCheck,
  pathIds,
} from '#domain/companies/units/unit-tree/unit-tree'
import type { AuditActor } from '../../../_shared/_repo/audit-event.d1.repo'
import {
  type ChangeLimit,
  countChange,
} from '../../../_shared/rate-limit/company-change/company-change'
import { memberAccessRepo } from '../../_repo/member-access.d1.repo'
import { unitPlacementRepo } from '../../_repo/units/unit-placement.d1.repo'
import { unitTreeRepo } from '../../_repo/units/unit-tree.d1.repo'
import { CompaniesError } from '../../errors'
import {
  activeHolders,
  consequencesOf,
  memberAccessesOf,
  type Person,
  peopleOf,
} from '../units.unit-people.logic'
import { confirmMark } from '../units.unit-preview-mark.logic'
import { activeIds, rowIn } from '../units.unit-rows.logic'
import {
  type Company,
  callerScope,
  manageInside,
  manageUnit,
  named,
  now,
  unitIn,
} from '../units.unit-scope.logic'

type Refusal = Extract<MoveCheck, { ok: false }>['reason']

const REFUSALS = {
  root: 'companies.forbidden',
  cycle: 'companies.unit_move_cycle',
  inactive_target: 'companies.unit_inactive_parent',
  same_place: 'companies.invalid_request',
} as const satisfies Record<Refusal, string>

// The unit and its new parent, read with the whole tree, once the caller may move it there: they manage
// the unit and inside the new parent. The move and its preview share it.
export async function movePlace(
  env: GlobalDbEnv,
  {
    company,
    permissions,
    id,
    parentId,
  }: { company: Company; permissions: MemberPermissions; id: string; parentId: string },
) {
  const scope = callerScope(permissions)
  const units = await (await unitTreeRepo(env, company.shardId)).list(company.tenantId)
  const unit = unitIn(units, id)
  const target = unitIn(units, parentId)
  scope.require(manageUnit(unit.path))
  scope.require(manageInside(target.path))

  return { scope, units, unit, target, check: checkMove(unit, target) }
}

export function refuse(reason: Refusal): never {
  throw new CompaniesError(REFUSALS[reason])
}

type Place = Awaited<ReturnType<typeof movePlace>>

// Who would lose the access to the unit (they reach it only through where it is) and who would gain it (through
// the new place), and both as the history keeps them. The preview shows it, and the move goes ahead only while it
// is still what the preview showed.
export async function moveEffect(
  env: GlobalDbEnv,
  { company, units, unit, target }: Pick<Place, 'units' | 'unit' | 'target'> & { company: Company },
): Promise<{ loses: Person[]; gains: Person[]; consequences: AuditConsequence[] }> {
  const unitIds = [...new Set([...pathIds(unit.path), ...pathIds(target.path)])]
  const holders = activeHolders(
    await (await memberAccessRepo(env, company.shardId)).onUnits({
      tenantId: company.tenantId,
      unitIds,
    }),
    activeIds(units),
  )
  const diff = moveDiff(
    { unitPath: unit.path, newParentPath: target.path },
    memberAccessesOf(holders),
  )

  // Their role where the access came from: above the unit now, or at or above the new place.
  const loses = peopleOf(holders, {
    memberIds: diff.loses,
    on: (row) => isInside(unit.path, row.unitPath),
  })
  const gains = peopleOf(holders, {
    memberIds: diff.gains,
    on: (row) => row.unitPath === target.path || isInside(target.path, row.unitPath),
  })

  return {
    loses,
    gains,
    consequences: [
      ...consequencesOf(holders, { people: loses, effect: 'loses' }),
      ...consequencesOf(holders, { people: gains, effect: 'gains' }),
    ],
  }
}

// What the mark of a move's preview is made of: the people it names, not their names or roles.
export const moveMarkParts = ({ loses, gains }: { loses: Person[]; gains: Person[] }) => ({
  loses: loses.map((person) => person.memberId),
  gains: gains.map((person) => person.memberId),
})

// Whether a unit under `target` already holds the unit's name.
const isTakenUnder = (
  units: readonly { id: string; parentId: string | null; name: string | null }[],
  { unit, target }: { unit: { id: string; name: string | null }; target: { id: string } },
) =>
  isNameTaken(unit.name ?? '', {
    siblings: named(units.filter((other) => other.parentId === target.id)),
    selfId: unit.id,
  })

// The units on at or above the unit, in id order: who loses the access by the move is worked out from them.
const unitOnAbove = (units: readonly { id: string; isActive: boolean }[], path: string) => {
  const above = new Set(pathIds(path))

  return units
    .filter((row) => row.isActive && above.has(row.id))
    .map((row) => row.id)
    .sort()
}

// The unit and everything inside it, under `parentId`. Never into itself or its branch, into an inactive
// unit, or next to a sibling with its name, and only while who loses and gains the access is what the preview
// the person saw said (`previewMark`), which the write checks too through the units on above it. When the write
// refuses it, the tree is read again: a name taken since is that 409, a unit above turned on or off with the unit
// where it was is a stale preview, and any other concurrent change of the paths read refuses it as a cycle.
export async function moveUnit(
  env: GlobalDbEnv,
  {
    company,
    permissions,
    by,
    limit,
    id,
    parentId,
    previewMark,
  }: {
    company: Company
    permissions: MemberPermissions
    by: AuditActor
    limit: ChangeLimit
    id: string
    parentId: string
    previewMark: string
  },
) {
  const { scope, units, unit, target, check } = await movePlace(env, {
    company,
    permissions,
    id,
    parentId,
  })
  if (!check.ok) refuse(check.reason)
  if (isTakenUnder(units, { unit, target })) throw new CompaniesError('companies.unit_name_taken')
  const effect = await moveEffect(env, { company, units, unit, target })
  await confirmMark(previewMark, moveMarkParts(effect))
  await countChange(env, { tenantId: company.tenantId, area: 'units', limit })

  const unitOn = unitOnAbove(units, unit.path)
  const moved = await (await unitPlacementRepo(env, company.shardId)).move({
    tenantId: company.tenantId,
    unit: { ...unit, unitOn },
    target,
    consequences: effect.consequences,
    at: now(),
    by,
  })
  if (!moved) {
    const fresh = await (await unitTreeRepo(env, company.shardId)).list(company.tenantId)
    const current = unitIn(fresh, unit.id)
    if (isTakenUnder(fresh, { unit: current, target }))
      throw new CompaniesError('companies.unit_name_taken')
    const onChanged = unitOnAbove(fresh, unit.path).join() !== unitOn.join()
    if (current.path === unit.path && onChanged)
      throw new CompaniesError('companies.unit_preview_stale')
    throw new CompaniesError('companies.unit_move_cycle')
  }

  return rowIn(env, { company, scope, id: unit.id })
}
