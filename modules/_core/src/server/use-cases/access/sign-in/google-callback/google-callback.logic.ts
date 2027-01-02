import type { RequestOrigin } from '@workampo/server/http/request-origin'
import { AccessError } from '../../errors'
import type { IdentityProvider } from '../../identity/identity-provider/identity-provider'
import { completeSignIn, type SignInEnv } from '../complete-sign-in/complete-sign-in.logic'
import { isSameState } from '../google-start/google-start.logic'
import { recordEntry } from '../record-attempt/record-attempt.logic'

type GoogleAnswer = {
  code?: string | undefined
  state?: string | undefined
  error?: string | undefined
}

// Google's answer comes back through the browser: it counts only with the state this browser holds.
export async function completeGoogleSignIn(
  env: SignInEnv,
  {
    provider,
    expectedState,
    answer,
    origin,
    previousSessionToken,
  }: {
    provider: IdentityProvider
    expectedState: string | undefined
    answer: GoogleAnswer
    origin: RequestOrigin
    previousSessionToken: string | undefined
  },
) {
  if (!isSameState(expectedState, answer.state)) throw new AccessError('access.invalid_state')
  if (answer.error || !answer.code) throw new AccessError('access.google_failed')

  const identity = await provider
    .completeGoogleSignIn({ code: answer.code, ...origin })
    .catch((cause: unknown) => {
      throw new AccessError('access.google_failed', { cause })
    })

  const signedIn = await completeSignIn(env, { identity, previousSessionToken, origin })
  await recordEntry(env, { userId: signedIn.user.id, method: 'google', origin, now: new Date() })

  return signedIn
}
