import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import type { MemberAccess } from '#domain/companies/permissions/can/can'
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
import { unitTreeRepo } from '../../_repo/units/unit-tree.d1.repo'
import { CompaniesError } from '../../errors'
import { rowIn } from '../units.unit-rows.logic'
import {
  type Company,
  callerScope,
  found,
  manageUnit,
  named,
  now,
  textOf,
} from '../units.unit-scope.logic'

export type UpdateUnitInput = { name?: string | undefined; kind?: string | undefined }

// A unit that moves between the read and the write is read once more and decided again.
const ATTEMPTS = 2

type Read = {
  id: string
  parentId: string | null
  path: string
  name: string | null
  kind: string
}

// The name or the kind of a unit, or both. Only whoever manages the unit, so never the root, and never
// a sibling's name nor a core type that cannot go where the unit is (ADR-0072); one already so stays until its type
// changes. The same values again write nothing. The write itself checks the unit is still
// where it was read and no sibling took the name since.
export async function updateUnit(
  env: GlobalDbEnv,
  {
    company,
    access,
    by,
    limit,
    id,
    input,
  }: {
    company: Company
    access: MemberAccess
    by: AuditActor
    limit: ChangeLimit
    id: string
    input: UpdateUnitInput
  },
) {
  const name = input.name === undefined ? undefined : textOf(parseUnitName(input.name))
  const kind = input.kind === undefined ? undefined : kindOf(textOf(parseUnitKind(input.kind)))
  const { tenantId, shardId } = company
  const tree = await unitTreeRepo(env, shardId)
  const read = () => tree.find({ tenantId, id }).then(found)
  // A sibling of the unit, where it was read, already holds the new name.
  const refuseTaken = async (unit: Read) => {
    if (name === undefined || unit.parentId === null) return
    const siblings = await tree.children({ tenantId, parentId: unit.parentId })
    if (isNameTaken(name, { siblings: named(siblings), selfId: unit.id }))
      throw new CompaniesError('companies.unit_name_taken')
  }
  // The type the unit already has, also when it is stored by its name from before the keys.
  const isSameKind = (unit: Read) => kind === undefined || kind === kindOf(unit.kind)
  const refuseMisplaced = async (unit: Read) => {
    if (kind === undefined || isSameKind(unit) || unit.parentId === null) return
    const parent = found(await tree.find({ tenantId, id: unit.parentId }))
    if (!kindFits(kind, { isRoot: parent.parentId === null, kind: parent.kind }))
      throw new CompaniesError('companies.unit_kind_misplaced')
  }
  const isSame = (unit: Read) => (name === undefined || name === unit.name) && isSameKind(unit)
  const scope = callerScope(access)

  let unit: Read = await read()
  for (let attempt = 1; ; attempt++) {
    scope.require(manageUnit(unit.path))
    await refuseMisplaced(unit)
    await refuseTaken(unit)
    // The values it already has are no change: nothing to write, nor to count for the limit.
    if (isSame(unit)) break
    if (attempt === 1) await countChange(env, { tenantId, area: 'units', limit })
    const written = await tree.update({
      tenantId,
      unit,
      ...(name !== undefined && { name }),
      // The same type goes as it is stored: no change by itself, and still the last write if another came since.
      ...(kind !== undefined && { kind: isSameKind(unit) ? unit.kind : kind }),
      at: now(),
      by,
    })
    if (written) break
    // Nothing written: the same values since, a sibling that took the name since, or a move.
    const again = await read()
    if (again.path === unit.path) {
      await refuseTaken(again)
      break
    }
    // Moved again while it was read once more: a concurrent move's conflict, as the move answers it.
    if (attempt === ATTEMPTS) {
      scope.require(manageUnit(again.path))
      throw new CompaniesError('companies.unit_move_cycle')
    }
    unit = again
  }

  return rowIn(env, { company, scope, id: unit.id })
}
