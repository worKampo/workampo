import { Hono } from 'hono'
import { retryAfter } from './_shared/rate-limit/retry-after/retry-after.middleware'
import { accessRouter } from './access/access.router'
import { allUsersRouter } from './access/backoffice/_shared/all-users/all-users.router'
import { staffRouter } from './access/staff.router'
import { allCompaniesRouter } from './companies/backoffice/_shared/all-companies.router'
import { platformSettingsRouter } from './companies/backoffice/platform-settings/_shared/platform-settings/platform-settings.router'
import { companiesRouter } from './companies/companies.router'
import type { AppEnv, BoEnv } from './env'

// The core's routes under /api, as apps/api mounts them. app/use-cases imports AppType as a type only,
// as #server/use-cases/contract: the typed contract of hc (ADR-0019).
export const coreApi = new Hono<AppEnv>()
  .basePath('/api')
  .use(retryAfter)
  .route('/', accessRouter)
  .route('/', companiesRouter)

export type AppType = typeof coreApi

// The backoffice's, mounted by apps/bo at its own host: nothing of the app's answers there.
export const boApi = new Hono<BoEnv>()
  .basePath('/api')
  .use(retryAfter)
  .route('/', staffRouter)
  .route('/', allCompaniesRouter)
  .route('/', allUsersRouter)
  .route('/', platformSettingsRouter)

export type BoAppType = typeof boApi
