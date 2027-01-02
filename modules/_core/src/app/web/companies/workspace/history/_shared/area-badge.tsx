import { useTranslation } from 'react-i18next'
import type { HistoryEntry } from '#app/use-cases/companies/history/_shared/history.types'
import { areaText } from '../../../../_shared/history-names'
import { Badge } from '../../../../_shared/layout/_shared/badge'

// The section of the menu where it happened; support's in its own colour.
export function AreaBadge({ area }: { area: HistoryEntry['area'] }) {
  const { t } = useTranslation('history')
  const isSupport = area === 'support'

  return (
    <Badge tone={isSupport ? 'warn' : 'plain'} dot={isSupport}>
      {areaText(t, area)}
    </Badge>
  )
}
