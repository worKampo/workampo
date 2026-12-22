import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import {
  type AccessRequest,
  givenRole,
  readTargetToGive,
  retried,
  write,
} from '../access-change/access-change.logic'

// Gives the member `roleKey` on the unit; a member who already holds an access there has it changed (E11).
export async function giveAccess(env: GlobalDbEnv, input: AccessRequest & { roleKey: string }) {
  await retried(async () => {
    const read = await readTargetToGive(env, input)
    const roleKey = givenRole(input.company, {
      kind: 'give',
      target: read.target,
      roleKey: input.roleKey,
      unitPath: read.unit.path,
    })
    return write(env, { ...input, read, roleKey })
  })
}
