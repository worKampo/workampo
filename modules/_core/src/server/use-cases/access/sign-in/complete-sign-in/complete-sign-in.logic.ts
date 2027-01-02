import { newId } from '@workampo/server/crypto/uuid'
import { UniqueViolationError } from '@workampo/server/db/unique-violation-error'
import type { RequestOrigin } from '@workampo/server/http/request-origin'
import { newAltKey } from '#domain/_shared/alt-key/alt-key'
import type { VerifiedIdentity } from '#domain/_shared/identity'
import { sessionExpiresAt } from '#domain/access/session/session'
import { normalizeEmail } from '#domain/access/sign-in/email/email'
import { decideSignIn, type SignInDecision } from '#domain/access/sign-in/linking/linking'
import { signInOrigin } from '#domain/access/sign-in/sign-in-origin/sign-in-origin'
import { type CopiesEnv, sendPersonCopiesOrReport } from '../../../companies/person-copies'
import { identityRepo } from '../../_repo/identity.d1.repo'
import { commitSignIn } from '../../_repo/sign-in.d1.repo'
import { userRepo } from '../../_repo/user.d1.repo'
import { AccessError } from '../../errors'
import { hashSessionToken, newSessionToken } from '../../session/session-token/session-token.logic'

// DB_GLOBAL, and the copy queue for a changed email.
export type SignInEnv = CopiesEnv
type Env = SignInEnv
type SignIn = {
  identity: VerifiedIdentity
  previousSessionToken?: string | undefined
  /** From where: a session of the app keeps it. */
  origin?: RequestOrigin
  /** The member of the staff who enters the backoffice: the session is of there, not of the app. */
  staff?: { id: string; userId: string | null }
}
type User = { id: string; email: string }

// One use case for the code and for Google: the provider has already verified the identity.
export async function completeSignIn(env: Env, signIn: SignIn) {
  try {
    return await signInOnce(env, signIn)
  } catch (error) {
    // Two first sign-ins of one email race: the loser hits the unique index, or reads the winner's
    // user before its identity (the two reads are not one snapshot). Reading again settles both, and
    // draws another code for a new account whose code was taken meanwhile.
    if (!(error instanceof UniqueViolationError) && !isContactSupport(error)) throw error

    return signInOnce(env, signIn)
  }
}

async function signInOnce(env: Env, { identity, previousSessionToken, origin, staff }: SignIn) {
  const now = new Date()
  const at = now.toISOString()

  const [userBySubject, userByEmail] = await Promise.all([
    identityRepo(env).findUser(identity),
    userRepo(env).findByEmail(normalizeEmail(identity.email)),
  ])

  const decision = decideSignIn({
    identity,
    userBySubject: userBySubject ?? null,
    userByEmail: userByEmail ?? null,
  })

  if (decision.kind === 'refuse') throw new AccessError(decision.code)

  const user = userOf({ decision, now, current: userBySubject })
  // The email is the staff member's, and the account the provider opens is another.
  if (staff?.userId && staff.userId !== user.id) throw new AccessError('access.not_staff')

  const emailChanged = decision.kind === 'open' && !!decision.newEmail
  const altKey = decision.kind === 'create' ? await freeAltKey(env) : null
  const sessionToken = newSessionToken()

  // A new session on every sign-in; the one the browser brought stops working.
  await commitSignIn(env, {
    ...(altKey && {
      newUser: {
        user: { ...user, altKey, at },
        identity: { provider: identity.provider, subject: identity.subject },
      },
    }),
    ...(emailChanged && { emailChange: { ...user, at } }),
    ...(staff && { staffId: staff.id }),
    session: {
      id: newId(now),
      userId: user.id,
      tokenHash: await hashSessionToken(sessionToken),
      createdAt: at,
      expiresAt: sessionExpiresAt(now).toISOString(),
    },
    ...(origin && { origin: signInOrigin(origin) }),
    ...(previousSessionToken && { revokeTokenHash: await hashSessionToken(previousSessionToken) }),
  })

  // The copies of my data in the shards of my companies follow the new email.
  if (emailChanged) await sendPersonCopiesOrReport(env, user.id)

  return { user, sessionToken }
}

function userOf({
  decision,
  now,
  current,
}: {
  decision: Exclude<SignInDecision, { kind: 'refuse' }>
  now: Date
  current: User | undefined
}): User {
  if (decision.kind === 'create') return { id: newId(now), email: decision.email }

  return { id: decision.userId, email: decision.newEmail ?? current?.email ?? '' }
}

// The code is drawn again while another account holds it. Two accounts created at once could still draw
// the same one, a chance in 8·10⁷: the unique index refuses the second, and the sign-in runs again.
const ALT_KEY_DRAWS = 20

async function freeAltKey(env: Env) {
  const users = userRepo(env)
  for (let draw = 0; draw < ALT_KEY_DRAWS; draw++) {
    const altKey = newAltKey()
    if (!(await users.isAltKeyTaken(altKey))) return altKey
  }

  throw new Error(`no free code after ${ALT_KEY_DRAWS} draws`)
}

function isContactSupport(error: unknown) {
  return error instanceof AccessError && error.code === 'access.contact_support'
}
