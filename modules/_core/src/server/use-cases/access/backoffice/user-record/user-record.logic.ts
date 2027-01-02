import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { ProblemError } from '@workampo/server/http/problem-json'
import { attemptResult } from '#domain/access/sign-in/attempt/attempt'
import type { ErrorCode } from '#domain/errors'
import { allUsersRepo } from '../../_repo/all-users.d1.repo'
import { sessionRepo } from '../../_repo/session.d1.repo'
import { signInAttemptRepo } from '../../_repo/sign-in-attempt.d1.repo'

// At most this many attempts, and as many sessions: the last ones are what support asks about.
const LATEST = 50

// An account as worKampo's team sees it: its data, which only its person changes, its companies, each with their
// strongest role there, and how it enters: its last attempts and the sessions it has open.
export async function userRecord(env: GlobalDbEnv, idOrAltKey: string) {
  const now = new Date()
  const repo = allUsersRepo(env)
  const user = await repo.find(idOrAltKey)
  // The general one: a text of this domain's own would weigh on the sign-in page of the app.
  if (!user) throw new ProblemError<ErrorCode>({ code: 'api.not_found', status: 404 })

  const [companies, attempts, sessions] = await Promise.all([
    repo.companiesOf(user.id),
    signInAttemptRepo(env).latestOf(user.id, LATEST),
    sessionRepo(env).activeOf(user.id, { now: now.toISOString(), limit: LATEST }),
  ])

  return {
    ...user,
    companies: companies.map(({ status, ...company }) => ({
      ...company,
      isSuspended: status === 'suspended',
    })),
    attempts: attempts.map(({ status, ...attempt }) => ({
      ...attempt,
      result: attemptResult({ status, createdAt: attempt.createdAt }, now),
    })),
    sessions,
  }
}
