import { Hono } from 'hono'
import { csrf } from 'hono/csrf'
import type { Schema } from 'hono/types'
import { parsedEnv } from '../../env/env'
import type { AppEnv } from '../../env/env.app-env'
import { errorTracking } from '../../sentry-error-tracking'
import {
  apiBodyLimit,
  apiNotFound,
  apiOnError,
  apiResponseHeaders,
} from '../api-behaviour/api-behaviour'
import { versionHeaders } from '../client-version/_shared/app-version-header'
import { clientVersionLog } from '../client-version/_shared/client-version-log'

type AppParts<
  ModuleEnv extends object,
  ModuleBindings extends object,
  S extends Schema,
  BasePath extends string,
> = {
  parseEnv: (bindings: ModuleBindings) => ModuleEnv
  routes: Hono<NoInfer<AppEnv<ModuleEnv, ModuleBindings>>, S, BasePath>
  pages: ReadonlyArray<(app: Hono<NoInfer<AppEnv<ModuleEnv, ModuleBindings>>>) => void>
}

// The API Worker's app: the platform's middleware, then the module's pages and routes. apps/api adds
// what reads the raw bindings (/health); a test builds its own to call it with bindings of its own.
export function createApp<
  ModuleEnv extends object,
  ModuleBindings extends object,
  S extends Schema,
  BasePath extends string,
>({ parseEnv, routes, pages }: AppParts<ModuleEnv, ModuleBindings, S, BasePath>) {
  const app = new Hono<AppEnv<ModuleEnv, ModuleBindings>>()

  app.use(errorTracking(app))
  app.use(clientVersionLog)
  app.use(versionHeaders)
  // A foreign page can only send a simple POST without a preflight: csrf() checks its Origin on form
  // content types. DELETE, PUT and JSON bodies need a preflight our API never grants.
  // First, so the answers of csrf() and parsedEnv carry the headers too.
  app.use('/api/*', apiResponseHeaders)
  app.on('POST', '/api/*', csrf())
  app.use('/api/*', parsedEnv(parseEnv))
  app.use('/api/*', apiBodyLimit)
  app.notFound(apiNotFound)
  app.onError(apiOnError)
  for (const mountPages of pages) mountPages(app)

  return app.route('/', routes)
}
