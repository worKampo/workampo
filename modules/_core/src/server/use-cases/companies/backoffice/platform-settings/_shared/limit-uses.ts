import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { levelOf, type SettingScope } from '#domain/_shared/platform-setting/platform-setting'
import type { PlatformSettingKey } from '#domain/companies/platform-settings/platform-settings'
import { coreLimits } from '#module'
import { settingsListRepo } from '../../../_repo/platform-settings/settings-list.d1.repo'
import { DECLARED, settingView } from './setting-view'

type Owner = { tenantId: string; userId: null } | { tenantId: null; userId: string }

// The limits a company or a person may have of their own. Each is the setting in force, their exception or else the
// general one, with the general figure and how much there is: null for what nobody counts as a whole.
export async function limitUses(
  env: GlobalDbEnv,
  { owner, used }: { owner: Owner; used: Partial<Record<PlatformSettingKey, number>> },
) {
  const scope: SettingScope = owner.tenantId === null ? 'person' : 'company'
  const settings = (await settingsListRepo(env, DECLARED).reaching(owner)).map(settingView)
  const isTheirs = (key: PlatformSettingKey) => {
    const scopes: readonly SettingScope[] = coreLimits[key].exceptions

    return scopes.includes(scope)
  }

  return settings
    .filter((setting) => setting.for === 'all' && isTheirs(setting.key))
    .map((general) => {
      const exception = settings.find(({ key, for: whom }) => key === general.key && whom === scope)
      const inForce = exception ?? general
      const count = used[general.key] ?? null

      return {
        ...inForce,
        general: general.value,
        used: count,
        level: levelOf({ used: count ?? 0, max: inForce.value }),
      }
    })
}
