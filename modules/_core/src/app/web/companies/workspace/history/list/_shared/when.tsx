import { useTranslation } from 'react-i18next'
import type { HistoryEntry } from '#app/use-cases/companies/history/_shared/history.types'
import { Hint } from '../../../../../_shared/layout/_shared/hint'
import { exactDateTime, shortDateTime } from '../../../../../_shared/short-date/short-date'

// The short date, with the exact one, seconds included, in its tooltip.
export function When({ entry }: { entry: HistoryEntry }) {
  const { i18n } = useTranslation('history')
  const date = new Date(entry.createdAt)

  return (
    <Hint content={exactDateTime(date, i18n.language)}>
      <time dateTime={entry.createdAt}>
        {shortDateTime(date, { language: i18n.language, now: new Date() })}
      </time>
    </Hint>
  )
}
