import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { type LimitSetting, limitFrom } from '#domain/_shared/platform-setting/platform-setting'
import { platformSettingRepo } from '../_repo/platform-setting.d1.repo'

// The limit of a setting for a company, a person or a person in a company; null when there is none.
export async function readLimit(
  env: GlobalDbEnv,
  {
    setting,
    tenantId = null,
    userId,
  }: { setting: LimitSetting; tenantId?: string | null; userId?: string },
) {
  const userIds = userId === undefined ? [] : [userId]

  return limitFrom(
    setting,
    await platformSettingRepo(env).changesFor({ key: setting.key, tenantId, userIds }),
  )
}

// The limit each of these people has of a setting that is theirs, in one read.
export async function readPersonLimits(
  env: GlobalDbEnv,
  { setting, userIds }: { setting: LimitSetting; userIds: readonly string[] },
) {
  const changes = await platformSettingRepo(env).changesFor({
    key: setting.key,
    tenantId: null,
    userIds,
  })

  return (userId: string) =>
    limitFrom(
      setting,
      changes.filter((change) => change.userId === null || change.userId === userId),
    )
}
