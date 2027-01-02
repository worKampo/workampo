import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { attemptsKeptSince } from '#domain/access/sign-in/attempt/attempt'
import { signInAttemptRepo } from '../../_repo/sign-in-attempt.d1.repo'

// The sign-in attempts older than 30 days. The daily cron runs this, in one query of the 50 it has.
export async function purgeSignInAttempts(env: GlobalDbEnv, now: Date) {
  await signInAttemptRepo(env).deleteOlderThan(attemptsKeptSince(now).toISOString())
}
