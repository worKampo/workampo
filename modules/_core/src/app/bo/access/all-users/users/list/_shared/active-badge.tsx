import { useTranslation } from 'react-i18next'
import { Badge } from '../../../../../../web/_shared/layout/_shared/badge'

// How an account is: every one is in use, since none can be blocked yet.
export function ActiveBadge() {
  const { t } = useTranslation('backoffice')

  return (
    <Badge tone="positive" dot>
      {t('users.states.active')}
    </Badge>
  )
}
