import { useTranslation } from 'react-i18next'
import { Badge } from '../../../../../_shared/layout/_shared/badge'
import { useDeadline } from './deadline-badge.hook'

const TONES = { pending: 'info', expiring: 'warn', expired: 'negative' } as const

export function DeadlineBadge({ expiresAt }: { expiresAt: string }) {
  const { t } = useTranslation('team')
  const { state, days } = useDeadline(expiresAt)

  return (
    <Badge tone={TONES[state]} dot>
      {state === 'pending' ? t('states.expires', { count: days }) : t(`states.${state}`)}
    </Badge>
  )
}
