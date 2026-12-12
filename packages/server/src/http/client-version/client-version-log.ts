import { isClientVersion } from '@workampo/protocol/client-version'
import { createMiddleware } from 'hono/factory'
import type { AppEnv } from '../../env/app-env'
import { tagClientVersion } from '../../error-tracking/sentry-error-tracking'

export const clientVersionLog = createMiddleware<AppEnv>(async (c, next) => {
  const clientVersion = c.req.header('X-Client-Version')
  if (isClientVersion(clientVersion)) {
    console.log(JSON.stringify({ clientVersion, method: c.req.method }))
    tagClientVersion(clientVersion)
  }
  await next()
})
