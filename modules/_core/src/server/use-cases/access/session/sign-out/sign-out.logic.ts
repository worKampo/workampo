import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { sessionRepo } from '../../_repo/session.d1.repo'
import { hashSessionToken } from '../session-token/session-token.logic'

export async function signOut(env: GlobalDbEnv, sessionToken: string) {
  const tokenHash = await hashSessionToken(sessionToken)

  await sessionRepo(env).revokeByTokenHash(tokenHash, new Date().toISOString())
}
