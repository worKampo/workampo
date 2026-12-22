import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { type AccessRequest, decide, readTarget, requireHeld, write } from '../access-change.logic'

// Removes the member's access on the unit; it counts from their next request.
export async function removeAccess(env: GlobalDbEnv, input: AccessRequest) {
  const read = await readTarget(env, input)
  const access = requireHeld(input.company, read)
  decide(input.company, { kind: 'remove', target: read.target, access })
  await write(env, { ...input, unit: read.unit, roleKey: null })
}
