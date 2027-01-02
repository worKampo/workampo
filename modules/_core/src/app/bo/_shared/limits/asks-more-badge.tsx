import { useTranslation } from 'react-i18next'
import { Badge } from '../../../web/_shared/layout/_shared/badge'

// Beside the state of a company or an account: it asks for a higher limit, and nobody has answered yet.
export function AsksMoreBadge() {
  const { t } = useTranslation('backoffice')

  return (
    <Badge tone="info" dot>
      {t('asking.badge')}
    </Badge>
  )
}
