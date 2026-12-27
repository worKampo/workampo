import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import {
  type AccessRequest,
  givenRole,
  readTargetToGive,
  requireHeld,
  retried,
} from '../access-change/access-change.logic'
import { writeAccess } from '../access-change/access-change.write.logic'

// Changes the role of the member's one access on the unit; an access removed meanwhile is not given back. The entries
// it left in the history.
export async function changeAccess(env: GlobalDbEnv, input: AccessRequest & { roleKey: string }) {
  return retried(async (isFirst) => {
    const read = await readTargetToGive(env, input)
    const access = requireHeld(input, { ...read, given: input.roleKey })
    const roleKey = givenRole(input.company, {
      kind: 'change',
      target: read.target,
      access,
      roleKey: input.roleKey,
    })

    return writeAccess(env, { ...input, read, roleKey, isFirst })
  })
}
