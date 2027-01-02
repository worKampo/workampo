import type { Language } from '@workampo/i18n'
import { type ListQuery, listCounts } from '@workampo/protocol/list-query'
import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import {
  type PlatformSettingKey,
  platformSettingsList,
  SETTING_KEYS,
} from '#domain/companies/platform-settings/platform-settings'
import { limitTexts } from '#i18n/limits'
import { userLanguage } from '../../../../access/user-language'
import { settingsListRepo } from '../../../_repo/platform-settings/settings-list.d1.repo'
import { DECLARED, settingView } from '../_shared/setting-view'

// The general settings and the exceptions, by name in the language of who asks. `companies`: the ones with an
// exception, to filter by them.
export async function listSettings(
  env: GlobalDbEnv,
  { query, userId }: { query: ListQuery; userId: string },
) {
  const language = (await userLanguage(env, userId)) ?? 'es'
  const { rows, total, byKey, byAudience, inCompany } = await settingsListRepo(
    env,
    byName(language),
  ).page(query, { names: NAMES })

  return {
    items: rows.map(settingView),
    total,
    counts: listCounts(platformSettingsList, { key: byKey, for: byAudience, company: inCompany }),
    companies: inCompany.map(({ value, name }) => ({ id: value, name })),
  }
}

const nameOf = (key: PlatformSettingKey, language: Language) =>
  limitTexts[language].core[key.replace('core.', '') as keyof typeof limitTexts.en.core].name

const byName = (language: Language) =>
  DECLARED.toSorted((a, b) =>
    nameOf(a.key, language).localeCompare(nameOf(b.key, language), language),
  )

// Their names are only in the texts, not in the database: the search gets them all, in any language.
const NAMES = SETTING_KEYS.map((key) => ({
  key,
  names: (Object.keys(limitTexts) as Language[]).map((language) => nameOf(key, language)),
}))
