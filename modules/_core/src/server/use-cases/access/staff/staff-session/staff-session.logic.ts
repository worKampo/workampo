import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { isSessionValid } from '#domain/access/session/session'
import { staffSessionRepo } from '../../_repo/staff/staff-session.d1.repo'
import { hashSessionToken } from '../../session/session-token/session-token.logic'

export async function readStaffSession(env: GlobalDbEnv, token: string | undefined) {
  if (!token) return undefined
  const session = await staffSessionRepo(env).findByTokenHash(await hashSessionToken(token))
  if (!session?.userId || !isSessionValid(session, new Date())) return undefined

  return { userId: session.userId, role: session.role }
}

export async function signOutStaff(env: GlobalDbEnv, token: string) {
  const tokenHash = await hashSessionToken(token)

  await staffSessionRepo(env).revokeByTokenHash(tokenHash, new Date().toISOString())
}
