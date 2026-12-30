import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import type { AuditConsequence } from '#domain/_shared/audit-entry/audit-entry'
import type { MemberPermissions } from '#domain/companies/permissions/can/can'
import { deactivationEffect } from '#domain/companies/units/unit-access/unit-access'
import type { AuditActor } from '../../../_shared/_repo/audit-event.d1.repo'
import {
  type ChangeLimit,
  countChange,
} from '../../../_shared/rate-limit/company-change/company-change'
import { unitActivationRepo } from '../../_repo/units/unit-activation.d1.repo'
import { unitTreeRepo } from '../../_repo/units/unit-tree.d1.repo'
import { CompaniesError } from '../../errors'
import {
  activeHolders,
  consequencesOf,
  memberAccessesOf,
  peopleOf,
} from '../units.unit-people.logic'
import { confirmMark } from '../units.unit-preview-mark.logic'
import { activeIds, readTree, rowIn } from '../units.unit-rows.logic'
import {
  type Company,
  callerScope,
  found,
  manageUnit,
  now,
  unitIn,
} from '../units.unit-scope.logic'

// The unit and the whole tree, read once the caller may deactivate or reactivate it: whoever manages the
// unit, so never the root. The preview, the deactivation and the reactivation share it. A unit of another
// company, or none, is the same 404.
export async function activationPlace(
  env: GlobalDbEnv,
  { company, permissions, id }: { company: Company; permissions: MemberPermissions; id: string },
) {
  const scope = callerScope(permissions)
  const tree = await readTree(env, company)
  const unit = unitIn(tree.units, id)
  scope.require(manageUnit(unit.path))

  return { scope, tree, unit }
}

type Place = Awaited<ReturnType<typeof activationPlace>>

// Which units turn off and who is left with no access: what the preview shows, and what the deactivation checks
// is still what the preview showed.
export function deactivationOf({ tree, unit }: Pick<Place, 'tree' | 'unit'>) {
  const holders = activeHolders(tree.holders, activeIds(tree.units))

  return deactivationEffect(unit.path, tree.units, memberAccessesOf(holders))
}

// Who has their only access in the unit while it is on, with their role there, as the history keeps them: they lose
// it when the unit goes off and get it back when it comes on again.
function onlyAccessIn(
  { tree, unit }: Pick<Place, 'tree' | 'unit'>,
  effect: AuditConsequence['effect'],
) {
  const units = tree.units.map((row) => (row.id === unit.id ? { ...row, isActive: true } : row))
  const holders = activeHolders(tree.holders, activeIds(units))
  const { unitIds, memberIds } = deactivationEffect(unit.path, units, memberAccessesOf(holders))
  const inside = new Set(unitIds)

  return consequencesOf(holders, {
    people: peopleOf(holders, { memberIds, on: (row) => inside.has(row.unitId) }),
    effect,
  })
}

// The unit and every unit inside it off, nothing deleted and no path changed, only while what turns off and who
// loses the access is what the preview the person saw said (`previewMark`): the write itself turns off only the
// units the mark counted, so a unit turned on in between refuses it as a stale preview. Repeating it, or a branch
// already off, writes nothing and answers the same, whatever the mark. When the unit moved since it was read the
// write refuses, as a concurrent move does.
export async function deactivateUnit(
  env: GlobalDbEnv,
  {
    company,
    permissions,
    by,
    limit,
    id,
    previewMark,
  }: {
    company: Company
    permissions: MemberPermissions
    by: AuditActor
    limit: ChangeLimit
    id: string
    previewMark: string
  },
) {
  const place = await activationPlace(env, { company, permissions, id })
  const { scope, unit } = place
  if (!unit.isActive) return rowIn(env, { company, scope, id })
  const effect = deactivationOf(place)
  await confirmMark(previewMark, effect)
  await countChange(env, { tenantId: company.tenantId, area: 'units', limit })
  const written = await (await unitActivationRepo(env, company.shardId)).deactivate({
    tenantId: company.tenantId,
    unit,
    unitIds: effect.unitIds,
    consequences: onlyAccessIn(place, 'loses'),
    at: now(),
    by,
  })
  if (!written) await refuseUnlessOff(env, { company, unit })

  return rowIn(env, { company, scope, id })
}

// Nothing written is right only when the unit is off already. Still on where it was read, the units on inside it
// changed since the preview; anywhere else, it moved or went away meanwhile.
async function refuseUnlessOff(
  env: GlobalDbEnv,
  { company, unit }: { company: Company; unit: { id: string; path: string } },
) {
  const now = found(
    await (await unitTreeRepo(env, company.shardId)).find({
      tenantId: company.tenantId,
      id: unit.id,
    }),
  )
  if (!now.isActive) return
  throw new CompaniesError(
    now.path === unit.path ? 'companies.unit_preview_stale' : 'companies.unit_move_cycle',
  )
}

// Only the unit on again, and only when the unit above is on; what it held stays off. The unit already on
// answers the same. The write checks the unit above itself, so a deactivation arriving first wins.
export async function reactivateUnit(
  env: GlobalDbEnv,
  {
    company,
    permissions,
    by,
    limit,
    id,
  }: {
    company: Company
    permissions: MemberPermissions
    by: AuditActor
    limit: ChangeLimit
    id: string
  },
) {
  const place = await activationPlace(env, { company, permissions, id })
  const { scope, tree, unit } = place
  if (!unit.isActive) {
    const parent = tree.units.find((row) => row.id === unit.parentId)
    if (parent && !parent.isActive) throw new CompaniesError('companies.unit_inactive_parent')
    await countChange(env, { tenantId: company.tenantId, area: 'units', limit })
  }
  const written = await (await unitActivationRepo(env, company.shardId)).reactivate({
    tenantId: company.tenantId,
    unit,
    consequences: onlyAccessIn(place, 'gains'),
    at: now(),
    by,
  })
  if (!written) {
    const fresh = found(
      await (await unitTreeRepo(env, company.shardId)).find({ tenantId: company.tenantId, id }),
    )
    // Moved meanwhile: the write looked for the old path, so the unit above may well be on.
    if (fresh.path !== unit.path) throw new CompaniesError('companies.unit_move_cycle')
    if (!fresh.isActive) throw new CompaniesError('companies.unit_inactive_parent')
  }

  return rowIn(env, { company, scope, id })
}
