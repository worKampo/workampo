import type { Language } from '@workampo/i18n'
import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import { type SettingChange, saveSetting } from './update-company.setting.logic'

// The language of whoever has not chosen one. The one the company already has writes nothing, nor counts.
export async function changeDefaultLanguage(
  env: GlobalDbEnv,
  { defaultLanguage, ...change }: SettingChange & { defaultLanguage: Language },
) {
  const configVersion = await saveSetting(env, {
    change,
    holds: (profile) => profile.defaultLanguage === defaultLanguage,
    write: (profiles, made) => profiles.changeDefaultLanguage({ ...made, value: defaultLanguage }),
  })

  return { defaultLanguage, configVersion }
}
