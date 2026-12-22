import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import {
  type AccessRequest,
  givenRole,
  readTargetToGive,
  requireHeld,
  retried,
  write,
} from '../access-change/access-change.logic'

// Changes the role of the member's one access on the unit; an access removed meanwhile is not given back.
export async function changeAccess(env: GlobalDbEnv, input: AccessRequest & { roleKey: string }) {
  await retried(async () => {
    const read = await readTargetToGive(env, input)
    const access = requireHeld(input.company, { ...read, given: input.roleKey })
    const roleKey = givenRole(input.company, {
      kind: 'change',
      target: read.target,
      access,
      roleKey: input.roleKey,
    })
    return write(env, { ...input, read, roleKey })
  })
}
