import { type ListQuery, listCounts } from '@workampo/protocol/list-query'
import { foldedText } from '@workampo/server/db/d1-fold-sql'
import type { GlobalDbEnv } from '@workampo/server/db/global-db-env'
import {
  platformSettingsList,
  SETTING_KEYS,
} from '#domain/companies/platform-settings/platform-settings-list'
import { limitTexts } from '#i18n/limits'
import { settingsListRepo } from '../../../_repo/platform-settings/settings-list.d1.repo'
import { DECLARED, settingView } from '../_shared/setting-view'

// The general settings and the exceptions. `companies`: the ones with an exception, to filter by them.
export async function listSettings(env: GlobalDbEnv, query: ListQuery) {
  const { rows, total, byKey, byAudience, inCompany } = await settingsListRepo(env, DECLARED).page(
    query,
    { named: settingsNamed(query.q) },
  )

  return {
    items: rows.map(settingView),
    total,
    counts: listCounts(platformSettingsList, { key: byKey, for: byAudience, company: inCompany }),
    companies: inCompany.map(({ value, name }) => ({ id: value, name })),
  }
}

// Their names are only in the texts, so they are searched here: in any language, as the API does not know the reader's.
function settingsNamed(q: string) {
  const asked = foldedText(q)
  if (asked === '') return []

  return SETTING_KEYS.filter((key) => {
    const name = key.replace('core.', '') as keyof typeof limitTexts.en.core

    return Object.values(limitTexts).some((texts) =>
      foldedText(texts.core[name].name).includes(asked),
    )
  })
}
