import { Hono } from 'hono'
import type { AppEnv } from './_shared/http/app-env'
import { accessRouter } from './access/access.router'
import { companiesRouter } from './companies/companies.router'

// The core's routes under /api, as apps/api mounts them. Clients import AppType as a type only,
// as @workampo/core/api/contract: the typed contract of hc (ADR-0019).
export const coreApi = new Hono<AppEnv>()
  .basePath('/api')
  .route('/', accessRouter)
  .route('/', companiesRouter)

export type AppType = typeof coreApi
