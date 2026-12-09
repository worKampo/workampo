import type { GlobalDbEnv } from '../../../_shared/db/global-db-env'
import { userRepo } from '../../_repo/user.d1.repo'
import { AccessError } from '../../errors'

export async function readMe(env: GlobalDbEnv, userId: string) {
  const user = await userRepo(env).findById(userId)
  if (!user) throw new AccessError('access.unauthenticated')

  return user
}
