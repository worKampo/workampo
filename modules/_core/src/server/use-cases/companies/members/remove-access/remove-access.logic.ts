import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import {
  type AccessRequest,
  decide,
  readTarget,
  requireHeld,
  retried,
  write,
} from '../access-change/access-change.logic'

// Removes the member's access on the unit, the one the rules saw, unless it is their last one; it counts from their next
// request.
export async function removeAccess(env: GlobalDbEnv, input: AccessRequest) {
  await retried(async () => {
    const read = await readTarget(env, input)
    const access = requireHeld(input.company, read)
    decide(input.company, {
      kind: 'remove',
      target: read.target,
      access,
      isLast: read.isLast,
    })
    return write(env, { ...input, read, roleKey: null })
  })
}
