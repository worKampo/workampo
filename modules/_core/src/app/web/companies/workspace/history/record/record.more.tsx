import { useTranslation } from 'react-i18next'
import type { HistoryEntry } from '#app/use-cases/companies/history/_shared/history.types'
import { personText, unitText } from '../../../../_shared/history-names'
import { RecordHistoryLink } from '../../../../_shared/record/_shared/record-history-link'

// The icon beside a person or a unit of the record that leads to its history.
export function RecordMore({
  slug,
  person,
  unit,
}: {
  slug: string
  person?: Extract<HistoryEntry['target'], { type: 'member' }> | undefined
  unit?: HistoryEntry['units'][number] | undefined
}) {
  const { t } = useTranslation('history')
  const link = { to: '/c/$slug/history', params: { slug } } as const

  return (
    <>
      {person && (
        <RecordHistoryLink
          {...link}
          search={{ about: person.userId }}
          label={t('record.more_about', { person: personText(t, person) })}
        />
      )}
      {unit && (
        <RecordHistoryLink
          {...link}
          search={{ unit: unit.id }}
          label={t('record.more_in', { unit: unitText(t, unit) })}
        />
      )}
    </>
  )
}
