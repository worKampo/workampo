import { useTranslation } from 'react-i18next'
import { invitationDeadline } from '#domain/companies/invitations/invitation-expiry/invitation-expiry'
import { Badge } from '../../../../_shared/layout/_shared/badge'

const TONES = { pending: 'info', expiring: 'warn', expired: 'negative' } as const

// How long the link of an invitation has left.
export function DeadlineBadge({ expiresAt }: { expiresAt: string }) {
  const { t } = useTranslation('team')
  const { state, days } = invitationDeadline(expiresAt, new Date())

  return (
    <Badge tone={TONES[state]} dot>
      {state === 'pending' ? t('states.expires', { count: days }) : t(`states.${state}`)}
    </Badge>
  )
}
