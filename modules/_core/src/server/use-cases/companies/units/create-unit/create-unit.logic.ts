import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { isNameTaken, parseUnitKind, parseUnitName } from '#domain/companies/units/unit-name'
import { unitPlacementRepo } from '../../_repo/units/unit-placement.d1.repo'
import { unitTreeRepo } from '../../_repo/units/unit-tree.d1.repo'
import { CompaniesError } from '../../errors'
import { rowIn } from '../unit-rows.logic'
import { allow, type Company, callerScope, found, named, now, textOf } from '../unit-scope.logic'

// A parent that moves between the read and the insert is read once more; one that went off is refused.
const ATTEMPTS = 2

export type CreateUnitInput = { parentId: string; name: string; kind: string }

// A new active unit inside `parentId`, with its code. Only whoever manages inside the parent, never
// inside an inactive unit, never with a sibling's name.
export async function createUnit(
  env: GlobalDbEnv,
  { company, userId, input }: { company: Company; userId: string; input: CreateUnitInput },
) {
  const name = textOf(parseUnitName(input.name))
  const kind = textOf(parseUnitKind(input.kind))
  const { tenantId, shardId } = company
  const tree = await unitTreeRepo(env, shardId)
  const scope = await callerScope(env, company)

  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const parent = found(await tree.find({ tenantId, id: input.parentId }))
    allow(scope.manageInside(parent.path))
    if (!parent.isActive) throw new CompaniesError('companies.unit_inactive_parent')
    const siblings = await tree.children({ tenantId, parentId: parent.id })
    if (isNameTaken(name, { siblings: named(siblings) }))
      throw new CompaniesError('companies.unit_name_taken')

    const created = await (await unitPlacementRepo(env, shardId)).create({
      tenantId,
      parent,
      name,
      kind,
      at: now(),
      by: userId,
    })
    if (created) return rowIn(env, { company, scope, id: created.id })
  }

  throw new CompaniesError('companies.unit_inactive_parent')
}
