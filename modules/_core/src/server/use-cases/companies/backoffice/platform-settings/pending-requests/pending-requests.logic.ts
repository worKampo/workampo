import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { limitRequestRepo } from '../../../_repo/platform-settings/limit-request.d1.repo'

// How many companies and people wait for an answer, and who has waited longest.
export const pendingRequests = (env: GlobalDbEnv) => limitRequestRepo(env).pending()
