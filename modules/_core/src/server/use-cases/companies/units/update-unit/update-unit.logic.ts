import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { isNameTaken, parseUnitKind, parseUnitName } from '#domain/companies/units/unit-name'
import { unitTreeRepo } from '../../_repo/units/unit-tree.d1.repo'
import { CompaniesError } from '../../errors'
import { rowIn } from '../unit-rows.logic'
import { allow, type Company, callerScope, found, named, now, textOf } from '../unit-scope.logic'

export type UpdateUnitInput = { name?: string | undefined; kind?: string | undefined }

// The name or the kind of a unit, or both. Only whoever manages the unit, so never the root, and never
// a sibling's name. The same values again write nothing.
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
  const [scope, unit] = await Promise.all([
    callerScope(env, company),
    tree.find({ tenantId, id }).then(found),
  ])
  allow(scope.manage(unit.path))

  if (name !== undefined && unit.parentId !== null) {
    const siblings = await tree.children({ tenantId, parentId: unit.parentId })
    if (isNameTaken(name, { siblings: named(siblings), selfId: unit.id }))
      throw new CompaniesError('companies.unit_name_taken')
  }
  await tree.update({
    tenantId,
    id: unit.id,
    ...(name !== undefined && { name }),
    ...(kind !== undefined && { kind }),
    at: now(),
    by: userId,
  })

  return rowIn(env, { company, scope, id: unit.id })
}
