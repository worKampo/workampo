import { isBuildDate, isClientVersion } from '@workampo/protocol/client-version'
import { createMiddleware } from 'hono/factory'
import { z } from 'zod'

const optionalText = z.string().optional()
const clientVersion = z.string().refine(isClientVersion).optional()
const buildDate = z.string().refine(isBuildDate).optional()

// The platform's own variables; each module parses the rest of its configuration.
const platformSchema = z.object({
  APP_VERSION: clientVersion,
  APP_BUILD_DATE: buildDate,
  MIN_CLIENT_VERSION: buildDate,
  ENABLE_DEBUG_ERROR: optionalText,
})

// The raw bindings the platform reads, declared here so it never depends on an app's Env.
export type PlatformBindings = {
  ENVIRONMENT: string
  CF_VERSION_METADATA: WorkerVersionMetadata
  GIT_SHA?: string
  SENTRY_DSN?: string
  APP_VERSION?: string
  APP_BUILD_DATE?: string
  MIN_CLIENT_VERSION?: string
  ENABLE_DEBUG_ERROR?: string
}

export type PlatformEnv = z.infer<typeof platformSchema>

export function parsePlatformEnv(bindings: PlatformBindings): PlatformEnv {
  return platformSchema.parse(bindings)
}

// Parsed once per request, for the routes that need the configuration (/health does not): the
// platform's variables, then the module's.
export function parsedEnv<ModuleEnv extends object, ModuleBindings extends object>(
  parseModuleEnv: (bindings: ModuleBindings) => ModuleEnv,
) {
  return createMiddleware<{
    Bindings: PlatformBindings & ModuleBindings
    Variables: { env: PlatformEnv & ModuleEnv }
  }>(async (c, next) => {
    c.set('env', { ...parsePlatformEnv(c.env), ...parseModuleEnv(c.env) })
    await next()
  })
}
