import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { UniqueViolationError } from '@workampo/server/db/unique-violation-error'
import type { SettingScope } from '#domain/_shared/platform-setting/platform-setting'
import {
  audienceOf,
  type PlatformSettingKey,
} from '#domain/companies/platform-settings/platform-settings-list'
import { coreLimits } from '#module'
import type { AuditActor } from '../../../../_shared/_repo/audit-event.d1.repo'
import { settingChangeRepo } from '../../../_repo/platform-settings/setting-change.d1.repo'
import { CompaniesError } from '../../../errors'
import { checkedReason, checkedValue } from '../_shared/setting-write'
import { settingRecord } from '../setting-record/setting-record.logic'

type Input = {
  key: PlatformSettingKey
  companyId: string | null
  personId: string | null
  value: number | null
  reason: string
}

// An exception for a company, a person or a person in a company, whichever its setting allows. Its id is the key of the
// request, so the same one sent twice finds it already there.
export async function createException(
  env: GlobalDbEnv,
  { id, input, by }: { id: string; input: Input; by: AuditActor },
) {
  const target = { key: input.key, tenantId: input.companyId, userId: input.personId }
  const scopes: readonly SettingScope[] = coreLimits[input.key].exceptions
  const audience = audienceOf(target)
  if (audience === 'all' || !scopes.includes(audience))
    throw new CompaniesError('companies.invalid_request')
  const value = checkedValue(input.key, input.value)
  const reason = checkedReason(input.reason)
  const repo = settingChangeRepo(env)
  if (!(await repo.targetExists(target))) throw new CompaniesError('companies.not_found')

  try {
    await repo.add(
      { ...target, id },
      { step: { kind: 'created', after: value }, value, reason, by, at: new Date().toISOString() },
    )
  } catch (error) {
    if (!(error instanceof UniqueViolationError)) throw error
    const sent = await repo.stored(id)
    if (!sent) throw new CompaniesError('companies.exception_exists')
    if (
      sent.key !== target.key ||
      sent.tenantId !== target.tenantId ||
      sent.userId !== target.userId
    )
      throw new CompaniesError('companies.idempotency_mismatch')
  }

  return settingRecord(env, id)
}
