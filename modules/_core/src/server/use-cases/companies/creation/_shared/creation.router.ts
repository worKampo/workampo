import { Hono } from 'hono'
import type { AppEnv } from '../../../env'
import { askForPersonRoute } from '../../limit-requests/ask-for-person/ask-for-person.route'
import { addressRoute } from '../address/address.route'
import { checkSlugRoute } from '../check-slug/check-slug.route'
import { createCompanyRoute } from '../create-company/create-company.route'
import { readOwnedLimitRoute } from '../read-owned-limit/read-owned-limit.route'

export const creationRouter = new Hono<AppEnv>()
  .route('/', createCompanyRoute)
  .route('/', checkSlugRoute)
  .route('/', addressRoute)
  .route('/', readOwnedLimitRoute)
  .route('/', askForPersonRoute)
