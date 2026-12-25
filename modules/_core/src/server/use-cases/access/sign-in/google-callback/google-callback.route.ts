import { requestOrigin } from '@workampo/server/http/cloudflare-request-origin'
import { Hono } from 'hono'
import { safeReturnTo } from '#domain/access/sign-in/return-to/return-to'
import type { AppEnv } from '../../../env'
import { AccessError } from '../../errors'
import { identityProvider } from '../../identity/provider-registry/provider-registry'
import { readSessionCookie, setSessionCookie } from '../../session/session.cookie'
import { takeStateCookie } from '../_shared/google-state.cookie'
import { completeGoogleSignIn } from './google-callback.logic'

export const googleCallbackRoute = new Hono<AppEnv>().get(
  '/sessions/google/callback',
  async (c) => {
    const { state: expectedState, returnTo } = takeStateCookie(c)

    try {
      const { sessionToken } = await completeGoogleSignIn(c.env, {
        provider: identityProvider(c.var.env),
        expectedState,
        answer: c.req.query(),
        origin: requestOrigin(c),
        previousSessionToken: readSessionCookie(c),
      })
      setSessionCookie(c, sessionToken)

      // The cookie is unsigned: returnTo counts only if it is still safe.
      return c.redirect(safeReturnTo(returnTo) ?? '/home', 302)
    } catch (error) {
      if (!(error instanceof AccessError)) throw error

      // Only the error code in the URL, nothing personal.
      return c.redirect(`/login?error=${error.code}`, 302)
    }
  },
)
