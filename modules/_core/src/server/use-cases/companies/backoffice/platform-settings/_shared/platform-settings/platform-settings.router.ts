import { toProblem } from '@workampo/server/http/problem-json'
import { Hono } from 'hono'
import type { BoEnv } from '../../../../../env'
import { changeSettingRoute } from '../../change-setting/change-setting.route'
import { companyLimitsRoute } from '../../company-limits/company-limits.route'
import { createExceptionRoute } from '../../create-exception/create-exception.route'
import { declineRequestRoute } from '../../decline-request/decline-request.route'
import { listSettingsRoute } from '../../list-settings/list-settings.route'
import { pendingRequestsRoute } from '../../pending-requests/pending-requests.route'
import { personHistoryRoute } from '../../person-history/person-history.route'
import { personLimitsRoute } from '../../person-limits/person-limits.route'
import { removeExceptionRoute } from '../../remove-exception/remove-exception.route'
import { settingRecordRoute } from '../../setting-record/setting-record.route'

// The platform's settings (ADR-0109), which only worKampo's team sees and changes: each route asks for its session.
export const platformSettingsRouter = new Hono<BoEnv>()
  .route('/', listSettingsRoute)
  .route('/', settingRecordRoute)
  .route('/', createExceptionRoute)
  .route('/', changeSettingRoute)
  .route('/', removeExceptionRoute)
  .route('/', declineRequestRoute)
  .route('/', pendingRequestsRoute)
  .route('/', companyLimitsRoute)
  .route('/', personLimitsRoute)
  .route('/', personHistoryRoute)
  .onError((error) => {
    const problem = toProblem(error)
    if (!problem) throw error

    return problem
  })
