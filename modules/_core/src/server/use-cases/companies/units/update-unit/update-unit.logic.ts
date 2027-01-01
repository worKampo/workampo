import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import type { MemberPermissions } from '#domain/companies/permissions/can/can'
import { kindFits, kindOf } from '#domain/companies/units/unit-kind/unit-kind'
import {
  isNameTaken,
  parseUnitKind,
  parseUnitName,
} from '#domain/companies/units/unit-name/unit-name'
import type { AuditActor, PastChange } from '../../../_shared/_repo/audit-event.d1.repo'
import {
  type ChangeLimit,
  countChange,
} from '../../../_shared/rate-limit/company-change/company-change'
import { isStale } from '../../../_shared/row-version'
import { pastChangeRepo } from '../../_repo/history/past-change.d1.repo'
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

type UpdateUnitInput = {
  name?: string | undefined
  kind?: string | undefined
  version?: number | undefined
}

// A unit that moves between the read and the write is read once more and decided again.
const ATTEMPTS = 2

type Read = {
  id: string
  parentId: string | null
  path: string
  name: string | null
  kind: string
  version: number
}

// The name or the kind of a unit, or both. Only whoever manages the unit, so never the root, and never
// a sibling's name nor a core type that cannot go where the unit is (ADR-0072); one already so stays until its type
// changes. The same values again write nothing. The write itself checks the unit is still
// where it was read and no sibling took the name since. Given the version the change was made on, a unit that has
// another is a 409, after every other refusal: who can no longer make the change is told that. Answers the row and the entries it left in the history.
export async function updateUnit(env: GlobalDbEnv, asked: UpdateUnit) {
  const changes = await writeUnit(env, asked)
  const row = await rowIn(env, {
    company: asked.company,
    scope: callerScope(asked.permissions),
    id: asked.id,
  })

  return { ...row, changes }
}

export type UpdateUnit = {
  company: Company
  permissions: MemberPermissions
  by: AuditActor
  limit: ChangeLimit
  id: string
  input: UpdateUnitInput
}

// Whether the unit still has the name or the type a change left it.
export const holdsValue = (
  unit: { name: string | null; kind: string },
  { field, after }: { field: string; after?: unknown },
) => (field === 'kind' ? kindOf(unit.kind) === kindOf(String(after)) : unit.name === after)

// The write of `updateUnit`, for whoever does not need the row. With `undoes`, `input` is what that change replaced: it
// goes through the same checks, and it is a 409 when its datum has a later change or no longer holds what it left.
export async function writeUnit(
  env: GlobalDbEnv,
  {
    company,
    permissions,
    by,
    limit,
    id,
    input,
    undoes,
  }: UpdateUnit & { undoes?: PastChange & { after: string | null } },
): Promise<{ id: string; action: string }[]> {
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
  const field = name === undefined ? 'kind' : 'name'
  const refuseSuperseded = async (unit: Read) => {
    if (
      undoes &&
      !(
        holdsValue(unit, { field, after: undoes.after }) &&
        (await (await pastChangeRepo(env, shardId)).isLast({ tenantId, change: undoes }))
      )
    )
      throw new CompaniesError('companies.change_superseded')
  }
  const refuseStale = (unit: Read) => {
    if (isStale(unit, input.version)) throw new CompaniesError('companies.stale_version')
  }
  // Nothing written. An undo has nothing left to put back: the value changed since, whoever changed it.
  const nothing = () => {
    if (undoes) throw new CompaniesError('companies.change_superseded')

    return []
  }
  const scope = callerScope(permissions)

  let unit: Read = await read()
  for (let attempt = 1; ; attempt++) {
    scope.require(manageUnit(unit.path))
    await refuseSuperseded(unit)
    await refuseMisplaced(unit)
    await refuseTaken(unit)
    // The values it already has are no change: nothing to write, nor to count for the limit.
    if (isSame(unit)) return nothing()
    refuseStale(unit)
    if (attempt === 1) await countChange(env, { tenantId, area: 'units', limit })
    const written = await tree.update({
      tenantId,
      unit: { id, path: unit.path, version: input.version },
      ...(name !== undefined && { name }),
      // The same type goes as it is stored: no change by itself, and still the last write if another came since.
      ...(kind !== undefined && { kind: isSameKind(unit) ? unit.kind : kind }),
      at: now(),
      by,
      undoes: undoes && { ...undoes, held: name === undefined ? unit.kind : unit.name },
    })
    if (written.length > 0) return written
    // Nothing written: the same values since, a sibling that took the name since, another change, or a move.
    const again = await read()
    if (again.path === unit.path) {
      await refuseSuperseded(again)
      await refuseTaken(again)
      if (!isSame(again)) refuseStale(again)

      return nothing()
    }
    // Moved again while it was read once more: a concurrent move's conflict, as the move answers it.
    if (attempt === ATTEMPTS) {
      scope.require(manageUnit(again.path))
      throw new CompaniesError('companies.unit_move_cycle')
    }
    unit = again
  }
}
