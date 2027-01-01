import type { Language } from '@workampo/i18n'
import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import type { AuditActor } from '../../../_shared/_repo/audit-event.d1.repo'
import {
  type ChangeLimit,
  countChange,
} from '../../../_shared/rate-limit/company-change/company-change'
import { companyProfileRepo } from '../../_repo/company-profile.d1.repo'

type ChangeLanguage = {
  company: { tenantId: string; shardId: string }
  by: AuditActor
  limit: ChangeLimit
  defaultLanguage: Language
}

// The language of whoever has not chosen one. The one the company already has writes nothing, nor counts.
export async function changeDefaultLanguage(
  env: GlobalDbEnv,
  { company, by, limit, defaultLanguage }: ChangeLanguage,
) {
  const { tenantId, shardId } = company
  const profile = await companyProfileRepo(env, shardId)
  if ((await profile.find(tenantId))?.defaultLanguage === defaultLanguage)
    return { defaultLanguage }

  await countChange(env, { tenantId, area: 'settings', limit })
  await profile.changeDefaultLanguage({
    tenantId,
    language: defaultLanguage,
    by,
    at: new Date().toISOString(),
  })

  return { defaultLanguage }
}
