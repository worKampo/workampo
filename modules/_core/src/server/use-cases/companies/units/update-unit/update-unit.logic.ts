import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { isNameTaken, parseUnitKind, parseUnitName } from '#domain/companies/units/unit-name'
import { unitTreeRepo } from '../../_repo/units/unit-tree.d1.repo'
import { CompaniesError } from '../../errors'
import { rowIn } from '../unit-rows.logic'
import { allow, type Company, callerScope, found, named, now, textOf } from '../unit-scope.logic'

export type UpdateUnitInput = { name?: string | undefined; kind?: string | undefined }

// A unit that moves between the read and the write is read once more and decided again.
const ATTEMPTS = 2

type Read = { id: string; parentId: string | null; path: string }

// The name or the kind of a unit, or both. Only whoever manages the unit, so never the root, and never
// a sibling's name. The same values again write nothing. The write itself checks the unit is still
// where it was read and no sibling took the name since.
export async function updateUnit(
  env: GlobalDbEnv,
  {
    company,
    userId,
    id,
    input,
  }: { company: Company; userId: string; id: string; input: UpdateUnitInput },
) {
  const name = input.name === undefined ? undefined : textOf(parseUnitName(input.name))
  const kind = input.kind === undefined ? undefined : textOf(parseUnitKind(input.kind))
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
  const [scope, first] = await Promise.all([callerScope(env, company), read()])

  let unit: Read = first
  for (let attempt = 1; ; attempt++) {
    allow(scope.manage(unit.path))
    await refuseTaken(unit)
    const written = await tree.update({
      tenantId,
      unit,
      ...(name !== undefined && { name }),
      ...(kind !== undefined && { kind }),
      at: now(),
      by: userId,
    })
    if (written) break
    // Nothing written: the same values again, a sibling that took the name since, or a move.
    const again = await read()
    if (again.path === unit.path) {
      await refuseTaken(again)
      break
    }
    // Moved again while it was read once more: a concurrent move's conflict, as the move answers it.
    if (attempt === ATTEMPTS) {
      allow(scope.manage(again.path))
      throw new CompaniesError('companies.unit_move_cycle')
    }
    unit = again
  }

  return rowIn(env, { company, scope, id: unit.id })
}
