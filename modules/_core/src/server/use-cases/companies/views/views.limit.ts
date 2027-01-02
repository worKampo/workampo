import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { coreLimits } from '#module'
import { readLimit } from '../../_shared/read-limit/read-limit'
import type { Company } from './views.owner'

// How many views the person may save in each table of the company.
export const viewsLimit = (
  env: GlobalDbEnv,
  { company, userId }: { company: Company; userId: string },
) => readLimit(env, { setting: coreLimits['core.max-views'], tenantId: company.tenantId, userId })
