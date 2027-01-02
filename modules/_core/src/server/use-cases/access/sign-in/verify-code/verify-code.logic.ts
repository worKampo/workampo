import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import type { RequestOrigin } from '@workampo/server/http/request-origin'
import { hitRateLimit } from '../../../_shared/rate-limit/rate-limit'
import { AccessError } from '../../errors'
import type { IdentityProvider } from '../../identity/identity-provider/identity-provider'
import { InvalidCodeError } from '../../identity/identity-provider/identity-provider'
import { completeSignIn, type SignInEnv } from '../complete-sign-in/complete-sign-in.logic'

export type CodeAttempt = {
  provider: IdentityProvider
  limits: { perEmail: number; windowSeconds: number }
  email: string
  code: string
  origin: RequestOrigin
}

// The code arm of sign-in, symmetric with Google's: limit, verify with the provider, sign in.
export async function completeCodeSignIn(
  env: SignInEnv,
  { previousSessionToken, ...attempt }: CodeAttempt & { previousSessionToken: string | undefined },
) {
  const identity = await verifyCode(env, attempt)

  return completeSignIn(env, { identity, previousSessionToken })
}

// Who the code says the person is, past the limit of attempts.
export async function verifyCode(
  env: GlobalDbEnv,
  { provider, limits, email, code, origin }: CodeAttempt,
) {
  // Every attempt counts, right or wrong, before the provider is asked (@id:access-96-4).
  const isOverLimit = await hitRateLimit(env, {
    purpose: 'code_attempt',
    subjectKind: 'email',
    subject: email,
    threshold: limits.perEmail,
    windowSeconds: limits.windowSeconds,
    now: new Date(),
  })

  if (isOverLimit) throw new AccessError('access.too_many_attempts')

  return provider.completeCodeSignIn({ email, code, ...origin }).catch((error: unknown) => {
    if (error instanceof InvalidCodeError)
      throw new AccessError('access.invalid_code', { cause: error })

    throw error
  })
}
