import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { normalizeEmail } from '#domain/access/sign-in/email/email'
import { staffRepo } from '../../_repo/staff/staff.d1.repo'
import { AccessError } from '../../errors'
import type { IdentityProvider } from '../../identity/identity-provider/identity-provider'
import {
  completeSignIn,
  type SignInEnv,
} from '../../sign-in/complete-sign-in/complete-sign-in.logic'
import {
  type CodeRequest,
  countCodeRequest,
  type Limits,
} from '../../sign-in/start-code/start-code.logic'
import { type CodeAttempt, verifyCode } from '../../sign-in/verify-code/verify-code.logic'

// Only the team gets a code. Anyone else is told the same with or without an account in the app, and their
// requests count towards the same limits, so it cannot be used to try emails one after another.
export async function startStaffSignIn(
  env: GlobalDbEnv,
  {
    provider,
    limits,
    request,
  }: { provider: IdentityProvider; limits: Limits; request: CodeRequest },
) {
  await countCodeRequest(env, { limits, request })
  await staffMember(env, request.email)

  await provider.startCodeSignIn(request)
}

// Who the staff member is comes from the verified email, never from the one typed: a code of the app opens
// nothing here to who is not in the team.
export async function completeStaffSignIn(
  env: SignInEnv,
  { previousSessionToken, ...attempt }: CodeAttempt & { previousSessionToken: string | undefined },
) {
  const identity = await verifyCode(env, attempt)
  const staff = await staffMember(env, normalizeEmail(identity.email))

  return completeSignIn(env, { identity, previousSessionToken, staff })
}

async function staffMember(env: GlobalDbEnv, email: string) {
  const member = await staffRepo(env).findByEmail(email)
  if (!member) throw new AccessError('access.not_staff')

  return member
}
