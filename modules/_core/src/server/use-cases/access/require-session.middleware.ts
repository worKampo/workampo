import { problemJson } from '@workampo/server/http/problem-json'
import type { Context } from 'hono'
import { createMiddleware } from 'hono/factory'
import { isSessionValid } from '#domain/access/session/session'
import type { ErrorCode } from '#domain/errors'
import type { AppEnv } from '../env'
import { sessionRepo } from './_repo/session.d1.repo'
import { readSessionCookie } from './session/session.cookie'
import { hashSessionToken } from './session/session-token/session-token.logic'

export type SessionVariables = { session: { id: string; userId: string } }

export const requireSession = createMiddleware<AppEnv & { Variables: SessionVariables }>(
  async (c, next) => {
    const session = await readSession(c)
    if (!session)
      return problemJson({ code: 'access.unauthenticated' satisfies ErrorCode, status: 401 })

    c.set('session', session)
    await next()
  },
)

// The one place a request's session is resolved (ADR-0057): the cookie now, a Bearer token with the app.
export async function readSession<E extends AppEnv>(
  c: Context<E>,
): Promise<SessionVariables['session'] | undefined> {
  const token = readSessionCookie(c)
  if (!token) return undefined
  const session = await sessionRepo(c.env).findByTokenHash(await hashSessionToken(token))
  if (!session || !isSessionValid(session, new Date())) return undefined

  return { id: session.id, userId: session.userId }
}
