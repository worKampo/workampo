import { useEffect, useReducer } from 'react'
import { useTranslation } from 'react-i18next'
import {
  invitationDeadline,
  untilNextDay,
} from '#domain/companies/invitations/invitation-expiry/invitation-expiry'
import { Badge } from '../../../../../_shared/layout/_shared/badge'

const TONES = { pending: 'info', expiring: 'warn', expired: 'negative' } as const
// A timer may ring a little early.
const MARGIN_MS = 1000

// How long the link of an invitation has left, right also on a page left open.
export function DeadlineBadge({ expiresAt }: { expiresAt: string }) {
  const { t } = useTranslation('team')
  const [, drawAgain] = useReducer((times: number) => times + 1, 0)
  const { state, days } = invitationDeadline(expiresAt, new Date())
  useEffect(() => {
    if (days === 0) return
    const timer = setTimeout(
      drawAgain,
      untilNextDay(expiresAt, { days, now: new Date() }) + MARGIN_MS,
    )

    return () => clearTimeout(timer)
  }, [expiresAt, days])

  return (
    <Badge tone={TONES[state]} dot>
      {state === 'pending' ? t('states.expires', { count: days }) : t(`states.${state}`)}
    </Badge>
  )
}
