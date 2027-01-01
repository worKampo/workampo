import { zValidator } from '@hono/zod-validator'
import { resolveLanguage } from '@workampo/i18n/resolve-language'
import { requestOrigin } from '@workampo/server/http/cloudflare-request-origin'
import { Hono } from 'hono'
import {
  startCodeSignInSchema,
  verifyCodeSchema,
} from '#domain/access/sign-in/sign-in-code/sign-in-code'
import type { BoEnv } from '../../../env'
import { AccessError } from '../../errors'
import { identityProvider } from '../../identity/provider-registry/provider-registry'
import { staffSessionCookie } from '../../session/session.cookie'
import { completeStaffSignIn, startStaffSignIn } from './staff-sign-in.logic'

// The same paths as the app's sign-in, so its client serves both; with a code only, no Google.
export const staffSignInRoute = new Hono<BoEnv>()
  .post(
    '/sign-in-codes',
    zValidator('json', startCodeSignInSchema, (result) => {
      if (!result.success) throw new AccessError('access.invalid_email')
    }),
    async (c) => {
      const { env } = c.var

      await startStaffSignIn(c.env, {
        provider: identityProvider(env),
        limits: {
          perEmail: env.RATE_LIMIT_CODE_REQUESTS_PER_EMAIL,
          perIp: env.RATE_LIMIT_CODE_REQUESTS_PER_IP,
          windowSeconds: env.RATE_LIMIT_WINDOW_SECONDS,
        },
        request: {
          email: c.req.valid('json').email,
          locale: resolveLanguage(c.req.header('Accept-Language')),
          ...requestOrigin(c),
        },
      })

      return c.body(null, 202)
    },
  )
  .post(
    '/sessions',
    zValidator('json', verifyCodeSchema, (result) => {
      if (result.success) return

      const isEmailWrong = result.error.issues.some((issue) => issue.path[0] === 'email')
      throw new AccessError(isEmailWrong ? 'access.invalid_email' : 'access.invalid_code')
    }),
    async (c) => {
      const { env } = c.var

      const { user, sessionToken } = await completeStaffSignIn(c.env, {
        provider: identityProvider(env),
        limits: {
          perEmail: env.RATE_LIMIT_CODE_ATTEMPTS_PER_EMAIL,
          windowSeconds: env.RATE_LIMIT_WINDOW_SECONDS,
        },
        ...c.req.valid('json'),
        origin: requestOrigin(c),
        previousSessionToken: staffSessionCookie.read(c),
      })
      staffSessionCookie.set(c, sessionToken)

      return c.json({ user }, 201)
    },
  )
