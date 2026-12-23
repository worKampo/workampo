import { useTranslation } from 'react-i18next'
import { Badge } from '../../../../../_shared/layout/_shared/badge'

// Support in the colour of worKampo's staff, with no person: the company never learns who it was.
export function SupportBadge() {
  const { t } = useTranslation('history')

  return (
    <Badge tone="warn" dot>
      {t('people.support')}
    </Badge>
  )
}
