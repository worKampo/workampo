import { zValidator } from '@hono/zod-validator'
import { resolveLanguage } from '@workampo/i18n/resolve-language'
import { requestOrigin } from '@workampo/server/http/cloudflare-request-origin'
import { Hono } from 'hono'
import { startCodeSignInSchema } from '#domain/access/sign-in/sign-in-code/sign-in-code'
import type { AppEnv } from '../../../env'
import { AccessError } from '../../errors'
import { identityProvider } from '../../identity/provider-registry/provider-registry'
import { startCodeSignIn } from './start-code.logic'

export const startCodeRoute = new Hono<AppEnv>().post(
  '/sign-in-codes',
  zValidator('json', startCodeSignInSchema, (result) => {
    if (!result.success) throw new AccessError('access.invalid_email')
  }),
  async (c) => {
    const { env } = c.var

    await startCodeSignIn(c.env, {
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
