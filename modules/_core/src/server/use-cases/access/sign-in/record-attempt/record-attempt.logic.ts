import { newId } from '@workampo/server/crypto/uuid'
import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import type { RequestOrigin } from '@workampo/server/http/request-origin'
import { type AttemptMethod, codesExpiredAt } from '#domain/access/sign-in/attempt/attempt'
import { signInOrigin } from '#domain/access/sign-in/sign-in-origin/sign-in-origin'
import { signInAttemptRepo } from '../../_repo/sign-in-attempt.d1.repo'

// The sign-in attempts of each account, for who gives support (#849). Saving one never stops anybody from entering: a
// write that fails is only reported.

/** A code was sent. An email with no account leaves no trace. */
export const recordCodeRequest = (
  env: GlobalDbEnv,
  { email, origin, now }: { email: string; origin: RequestOrigin; now: Date },
) =>
  orReport(() =>
    signInAttemptRepo(env).createForEmail(email, {
      id: newId(now),
      method: 'code',
      status: 'pending',
      ...signInOrigin(origin),
      createdAt: now.toISOString(),
    }),
  )

/** The code written did not open the account. */
export const recordFailedCode = (env: GlobalDbEnv, { email, now }: { email: string; now: Date }) =>
  orReport(() =>
    signInAttemptRepo(env).settleLastCode(
      { email },
      { status: 'failed', askedAfter: codesExpiredAt(now).toISOString() },
    ),
  )

/** Someone entered: with the code they had asked for or, without one on record, as an attempt of its own. */
export const recordEntry = (
  env: GlobalDbEnv,
  {
    userId,
    method,
    origin,
    now,
  }: { userId: string; method: AttemptMethod; origin: RequestOrigin; now: Date },
) =>
  orReport(async () => {
    const attempts = signInAttemptRepo(env)
    const settled =
      method === 'code' &&
      (await attempts.settleLastCode(
        { userId },
        { status: 'entered', askedAfter: codesExpiredAt(now).toISOString() },
      ))
    if (settled) return

    await attempts.create({
      id: newId(now),
      userId,
      method,
      status: 'entered',
      ...signInOrigin(origin),
      createdAt: now.toISOString(),
    })
  })

// Without the message, which may hold personal data.
async function orReport(save: () => PromiseLike<unknown>): Promise<void> {
  try {
    await save()
  } catch (error) {
    console.error(
      JSON.stringify({
        event: 'access.sign_in_attempt_not_saved',
        error: error instanceof Error ? error.name : 'unknown',
      }),
    )
  }
}
