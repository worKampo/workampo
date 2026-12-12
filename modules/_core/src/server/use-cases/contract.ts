import { Hono } from 'hono'
import type { AppEnv } from './_shared/http/app-env'
import { retryAfter } from './_shared/rate-limit/retry-after.middleware'
import { accessRouter } from './access/access.router'
import { companiesRouter } from './companies/companies.router'

// The core's routes under /api, as apps/api mounts them. app/use-cases imports AppType as a type only,
// as #server/use-cases/contract: the typed contract of hc (ADR-0019).
export const coreApi = new Hono<AppEnv>()
  .basePath('/api')
  .use(retryAfter)
  .route('/', accessRouter)
  .route('/', companiesRouter)

export type AppType = typeof coreApi
