import { Hono } from 'hono'
import type { AppEnv } from '../../../env'
import { identityProvider } from '../../identity/provider-registry/provider-registry'
import { setStateCookie } from '../_shared/google-state.cookie'
import { startGoogleSignIn } from './google-start.logic'

export const googleStartRoute = new Hono<AppEnv>().get('/sessions/google', (c) => {
  const provider = identityProvider(c.var.env)
  const { url, ...cookie } = startGoogleSignIn({
    provider,
    origin: new URL(c.req.url).origin,
    returnTo: c.req.query('returnTo'),
  })
  setStateCookie(c, cookie)

  return c.redirect(url, 302)
})
