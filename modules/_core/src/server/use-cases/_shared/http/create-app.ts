import { Hono } from 'hono'
import { csrf } from 'hono/csrf'
import { coreApi } from '../../contract'
import { type AppEnv, parseCoreEnv } from '../../env'
import { versionHeaders } from '../client-version/app-version-header'
import { clientVersionLog } from '../client-version/client-version-log'
import { parsedEnv } from '../env'
import { errorTracking } from '../error-tracking/sentry-error-tracking'
import { mountProviderPages } from '../identity/provider-registry'
import { apiBodyLimit, apiNotFound, apiOnError, apiResponseHeaders } from './api-behaviour'

// The API Worker's app: the platform's middleware, then the core's routes. apps/api adds what reads
// the raw bindings (/health); a test builds its own to call it with bindings of its own.
export function createApp() {
  const app = new Hono<AppEnv>()

  app.use(errorTracking(app))
  app.use(clientVersionLog)
  app.use(versionHeaders)
  // A foreign page can only send a simple POST without a preflight: csrf() checks its Origin on form
  // content types. DELETE, PUT and JSON bodies need a preflight our API never grants.
  // First, so the answers of csrf() and parsedEnv carry the headers too.
  app.use('/api/*', apiResponseHeaders)
  app.on('POST', '/api/*', csrf())
  app.use('/api/*', parsedEnv(parseCoreEnv))
  app.use('/api/*', apiBodyLimit)
  app.notFound(apiNotFound)
  app.onError(apiOnError)
  mountProviderPages(app)

  return app.route('/', coreApi)
}
