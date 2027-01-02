import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { UniqueViolationError } from '@workampo/server/db/unique-violation-error'
import type { StaffRole } from '#domain/access/staff'
import type { PlatformSettingKey } from '#domain/companies/platform-settings/platform-settings'
import { coreLimits } from '#module'
import type { AuditActor } from '../../../../_shared/_repo/audit-event.d1.repo'
import { isStale } from '../../../../_shared/row-version'
import {
  settingChangeRepo,
  UNCHANGED_VERSION,
} from '../../../_repo/platform-settings/setting-change.d1.repo'
import { CompaniesError } from '../../../errors'
import { figureOf } from '../_shared/setting-view'
import { checkedReason, checkedValue, isException, isSettingKey } from '../_shared/setting-write'
import { settingRecord } from '../setting-record/setting-record.logic'

type Change = { value: number | null; reason: string; by: AuditActor; at: string }

// Changes an exception, by its id, or a general setting, by its key, which Support may not. Who already has more than
// the new figure keeps it: only adding is refused. The figure it already has changes nothing and leaves no entry;
// any other is refused when somebody changed the setting since the `version` it was read at.
export async function changeSetting(
  env: GlobalDbEnv,
  {
    id,
    input,
    staff,
    by,
  }: {
    id: string
    input: { value: number | null; reason: string; version?: number | undefined }
    staff: { role: StaffRole }
    by: AuditActor
  },
) {
  const isGeneral = isSettingKey(id)
  if (isGeneral && staff.role === 'support') throw new CompaniesError('companies.forbidden')
  const repo = settingChangeRepo(env)
  const row = isGeneral ? await repo.storedGeneral(id) : await repo.stored(id)
  const key = row?.key ?? id
  // Neither a general one nor an exception of a setting that is still declared.
  if (!isSettingKey(key) || (!isGeneral && !isException(row)))
    throw new CompaniesError('companies.not_found')
  const change: Change = {
    value: checkedValue(key, input.value),
    reason: checkedReason(input.reason),
    by,
    at: new Date().toISOString(),
  }

  const before = row ? figureOf(row.value) : coreLimits[key].start
  if (before === change.value) return settingRecord(env, id)
  if (isStale(row ?? { version: UNCHANGED_VERSION }, input.version))
    throw new CompaniesError('companies.stale_version')

  if (!row) await changeForTheFirstTime(env, { key, change })
  else {
    const step = { kind: 'changed', before, after: change.value } as const
    if (!(await repo.change(row, { ...change, step })))
      throw new CompaniesError('companies.stale_version')
  }

  return settingRecord(env, id)
}

// A general setting has no row until somebody changes it from the figure of the code.
async function changeForTheFirstTime(
  env: GlobalDbEnv,
  { key, change }: { key: PlatformSettingKey; change: Change },
) {
  const { start } = coreLimits[key]

  try {
    await settingChangeRepo(env).add(
      { id: crypto.randomUUID(), key, tenantId: null, userId: null },
      { ...change, step: { kind: 'changed', before: start, after: change.value } },
    )
  } catch (error) {
    if (error instanceof UniqueViolationError) throw new CompaniesError('companies.stale_version')
    throw error
  }
}
