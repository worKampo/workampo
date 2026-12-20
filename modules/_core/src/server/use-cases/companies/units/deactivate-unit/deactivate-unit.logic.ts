import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { unitActivationRepo } from '../../_repo/units/unit-activation.d1.repo'
import { unitTreeRepo } from '../../_repo/units/unit-tree.d1.repo'
import { CompaniesError } from '../../errors'
import { readTree, rowIn } from '../unit-rows.logic'
import { allow, type Company, callerScope, found, now, unitIn } from '../unit-scope.logic'

// The unit and the whole tree, read once the caller may deactivate or reactivate it: whoever manages the
// unit, so never the root. The preview, the deactivation and the reactivation share it. A unit of another
// company, or none, is the same 404.
export async function activationPlace(
  env: GlobalDbEnv,
  { company, id }: { company: Company; id: string },
) {
  const [scope, tree] = await Promise.all([callerScope(env, company), readTree(env, company)])
  const unit = unitIn(tree.units, id)
  allow(scope.manage(unit.path))

  return { scope, tree, unit }
}

// The unit and every unit inside it off, nothing deleted and no path changed. Repeating it, or a branch
// already off, writes nothing and answers the same. When the unit moved since it was read the write
// refuses, as a concurrent move does.
export async function deactivateUnit(
  env: GlobalDbEnv,
  { company, userId, id }: { company: Company; userId: string; id: string },
) {
  const { scope, unit } = await activationPlace(env, { company, id })
  const written = await (await unitActivationRepo(env, company.shardId)).deactivate({
    tenantId: company.tenantId,
    unit,
    at: now(),
    by: userId,
  })
  if (!written) await refuseUnlessOff(env, { company, id })

  return rowIn(env, { company, scope, id })
}

// Nothing written is right only when the unit is off already; otherwise it moved or went away meanwhile.
async function refuseUnlessOff(
  env: GlobalDbEnv,
  { company, id }: { company: Company; id: string },
) {
  const now = found(
    await (await unitTreeRepo(env, company.shardId)).find({ tenantId: company.tenantId, id }),
  )
  if (now.isActive) throw new CompaniesError('companies.unit_move_cycle')
}

// Only the unit on again, and only when the unit above is on; what it held stays off. The unit already on
// answers the same. The write checks the unit above itself, so a deactivation arriving first wins.
export async function reactivateUnit(
  env: GlobalDbEnv,
  { company, userId, id }: { company: Company; userId: string; id: string },
) {
  const { scope, unit } = await activationPlace(env, { company, id })
  const written = await (await unitActivationRepo(env, company.shardId)).reactivate({
    tenantId: company.tenantId,
    unit,
    at: now(),
    by: userId,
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
