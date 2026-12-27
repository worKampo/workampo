import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import {
  type AccessRequest,
  decide,
  readTarget,
  requireHeld,
  retried,
} from '../access-change/access-change.logic'
import { writeAccess } from '../access-change/access-change.write.logic'

// Removes the member's access on the unit, the one the rules saw, unless it is their last one; it counts from their next
// request. The entries it left in the history.
export async function removeAccess(env: GlobalDbEnv, input: AccessRequest) {
  return retried(async (isFirst) => {
    const read = await readTarget(env, input)
    const access = requireHeld(input, read)
    decide(input.company, {
      kind: 'remove',
      target: read.target,
      access,
      isLast: read.isLast,
    })

    return writeAccess(env, { ...input, read, roleKey: null, isFirst })
  })
}
