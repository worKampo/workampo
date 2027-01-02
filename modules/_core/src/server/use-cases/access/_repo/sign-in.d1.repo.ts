import { globalDb } from '@workampo/server/db/d1-global-db'
import { rethrowUniqueViolation } from '@workampo/server/db/unique-violation-error'
import type { SignInOrigin } from '#domain/access/sign-in/sign-in-origin/sign-in-origin'
import { identityRepo } from './identity.d1.repo'
import { sessionRepo } from './session.d1.repo'
import { staffRepo } from './staff/staff.d1.repo'
import { staffSessionRepo } from './staff/staff-session.d1.repo'
import { userRepo } from './user.d1.repo'

type Env = { DB_GLOBAL: D1Database }

// What one sign-in decided to write; this repo writes it all at once or nothing (ADR-0077).
export type SignInWrites = {
  newUser?: {
    user: { id: string; email: string; altKey: string; at: string }
    identity: { provider: 'workos'; subject: string }
  }
  emailChange?: { id: string; email: string; at: string }
  /** Whose session of the backoffice it is; without it, the session is of the app. */
  staffId?: string
  session: { id: string; userId: string; tokenHash: string; createdAt: string; expiresAt: string }
  /** From where a session of the app is opened. */
  origin?: SignInOrigin
  revokeTokenHash?: string | undefined
}

export async function commitSignIn(env: Env, writes: SignInWrites) {
  const users = userRepo(env)
  // The user goes first: the identity and the session reference it.
  const userWrites = writes.newUser
    ? [
        users.create({
          id: writes.newUser.user.id,
          email: writes.newUser.user.email,
          altKey: writes.newUser.user.altKey,
          createdAt: writes.newUser.user.at,
          updatedAt: writes.newUser.user.at,
        }),
        identityRepo(env).create({
          ...writes.newUser.identity,
          userId: writes.newUser.user.id,
          createdAt: writes.newUser.user.at,
        }),
      ]
    : []
  const emailWrites = writes.emailChange
    ? [
        users.changeEmail({
          id: writes.emailChange.id,
          email: writes.emailChange.email,
          updatedAt: writes.emailChange.at,
        }),
      ]
    : []

  const [first, ...rest] = [
    ...userWrites,
    ...emailWrites,
    ...(writes.staffId === undefined
      ? appSession(env, writes)
      : staffSession(env, { ...writes, staffId: writes.staffId })),
  ]
  if (!first) throw new Error('a sign-in always writes its session')

  await globalDb(env)
    .batch([first, ...rest])
    .catch(rethrowUniqueViolation)
}

function appSession(env: Env, { session, origin, revokeTokenHash }: SignInWrites) {
  const sessions = sessionRepo(env)

  return [
    sessions.create({ ...session, ...origin, revokedAt: null }),
    ...(revokeTokenHash ? [sessions.revokeByTokenHash(revokeTokenHash, session.createdAt)] : []),
  ]
}

function staffSession(
  env: Env,
  { staffId, session, revokeTokenHash }: SignInWrites & { staffId: string },
) {
  const sessions = staffSessionRepo(env)
  const { userId, ...fields } = session

  return [
    staffRepo(env).join({ id: staffId, userId, updatedAt: session.createdAt }),
    sessions.create({ ...fields, staffId, revokedAt: null }),
    ...(revokeTokenHash ? [sessions.revokeByTokenHash(revokeTokenHash, session.createdAt)] : []),
  ]
}
