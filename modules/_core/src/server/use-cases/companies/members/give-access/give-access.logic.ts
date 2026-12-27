import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { CompaniesError } from '../../errors'
import {
  type AccessRequest,
  givenRole,
  readTargetToGive,
  retried,
} from '../access-change/access-change.logic'
import { writeAccess } from '../access-change/access-change.write.logic'

// Gives the member `roleKey` on the unit; a member who already holds an access there has it changed (E11). A unit that is
// off gives no access to anyone new. The entries it left in the history.
export async function giveAccess(env: GlobalDbEnv, input: AccessRequest & { roleKey: string }) {
  return retried(async (isFirst) => {
    const read = await readTargetToGive(env, input)
    const roleKey = givenRole(input.company, {
      kind: 'give',
      target: read.target,
      roleKey: input.roleKey,
      unitPath: read.unit.path,
    })
    if (!read.unit.isActive && !read.held)
      throw new CompaniesError(input.undoes ? 'companies.change_superseded' : 'companies.not_found')

    return writeAccess(env, { ...input, read, roleKey, isFirst })
  })
}
