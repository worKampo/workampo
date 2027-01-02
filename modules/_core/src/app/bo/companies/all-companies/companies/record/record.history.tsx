import { useTranslation } from 'react-i18next'
import {
  type CompanyEntry,
  useCompanyHistory,
} from '#app/use-cases/companies/backoffice/company-history/company-history.hook'
import type { PlatformSettingKey } from '#domain/companies/platform-settings/platform-settings'
import { entryText, personText, targetText } from '../../../../../web/_shared/history-names'
import { HistoryTab } from '../../../../_shared/history-tab'
import { ChangeBy } from '../../../../_shared/limits/_shared/change-by'
import { ChangeTime } from '../../../../_shared/limits/_shared/change-time'
import { useSettingNames } from '../../../../_shared/limits/_shared/setting-names.hook'

// «Historial»: what its people did, as the company sees it, with what support did, which here says who it was and why.
export function RecordHistory({ id }: { id: string }) {
  const { t } = useTranslation('backoffice')
  const history = useCompanyHistory(id)

  return (
    <HistoryTab
      query={history}
      lead={t('companies.record.history_lead')}
      none={t('companies.record.history_none')}
      items={history.data?.map((entry) => ({
        id: entry.id,
        text: <What entry={entry} />,
        when: <ChangeTime at={entry.createdAt} />,
        by: <Who entry={entry} />,
      }))}
    />
  )
}

// A limit says its name and what was done with it, and of whom when it is only of one person.
function What({ entry }: { entry: CompanyEntry }) {
  const { t } = useTranslation('history')
  const { nameOf, doneOf } = useSettingNames()
  const { setting, target } = entry
  const about = <bdi>{targetText(t, target)}</bdi>
  if (!setting)
    return (
      <>
        {entryText(t, entry)} · {about}
      </>
    )

  return (
    <>
      {nameOf(setting.key as PlatformSettingKey)} · {target.type === 'member' && <>{about} · </>}
      {doneOf(setting.step)}
    </>
  )
}

function Who({ entry: { actor, staff } }: { entry: CompanyEntry }) {
  const { t } = useTranslation('history')
  if (staff) return <ChangeBy {...staff} team={t('people.support')} />
  if (actor.type === 'support') return t('people.support')

  return <bdi>{personText(t, actor)}</bdi>
}
