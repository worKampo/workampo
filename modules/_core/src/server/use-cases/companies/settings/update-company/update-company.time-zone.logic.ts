import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { isTimeZoneOf } from '#domain/companies/countries/countries'
import type { AuditActor } from '../../../_shared/_repo/audit-event.d1.repo'
import {
  type ChangeLimit,
  countChange,
} from '../../../_shared/rate-limit/company-change/company-change'
import { companyProfileRepo } from '../../_repo/company-profile.d1.repo'
import { CompaniesError } from '../../errors'

type ChangeTimeZone = {
  company: { tenantId: string; shardId: string }
  by: AuditActor
  limit: ChangeLimit
  timeZone: string
}

// The zone that decides what day is today in the company, one of its country's. What is already kept is in UTC and
// does not change. The one the company already has writes nothing, nor counts.
export async function changeTimeZone(
  env: GlobalDbEnv,
  { company, by, limit, timeZone }: ChangeTimeZone,
) {
  const { tenantId, shardId } = company
  const profile = await companyProfileRepo(env, shardId)
  const current = await profile.find(tenantId)
  if (!current) throw new CompaniesError('companies.not_found')
  if (!isTimeZoneOf(current.country, timeZone))
    throw new CompaniesError('companies.invalid_request')
  if (current.timeZone === timeZone) return { timeZone }

  await countChange(env, { tenantId, area: 'settings', limit })
  await profile.changeTimeZone({ tenantId, value: timeZone, by, at: new Date().toISOString() })

  return { timeZone }
}
