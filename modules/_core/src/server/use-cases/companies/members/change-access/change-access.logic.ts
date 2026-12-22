import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import {
  type AccessRequest,
  givenRole,
  readTarget,
  requireHeld,
  write,
} from '../access-change.logic'

// Changes the role of the member's one access on the unit.
export async function changeAccess(env: GlobalDbEnv, input: AccessRequest & { roleKey: string }) {
  const read = await readTarget(env, input)
  const access = requireHeld(input.company, { ...read, given: input.roleKey })
  const roleKey = givenRole(input.company, {
    kind: 'change',
    target: read.target,
    access,
    roleKey: input.roleKey,
  })
  await write(env, { ...input, unit: read.unit, roleKey })
}
