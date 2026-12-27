import { useTranslation } from 'react-i18next'
import { invitationDeadline } from '#domain/companies/invitations/invitation-expiry/invitation-expiry'
import { Badge } from '../../../../_shared/layout/_shared/badge'
import { Row } from '../../../../_shared/layout/_shared/row'
import { mediumDate, nearDay } from '../../../../_shared/short-date/short-date'

// Until when the invitation works, under its button: a date for the text, or in the last two days a badge instead.
export function useInviteExpiry(expiresAt: string) {
  const { t, i18n } = useTranslation('invite')
  const now = new Date()
  const expiry = new Date(expiresAt)
  if (invitationDeadline(expiresAt, now).state !== 'expiring')
    return { date: mediumDate(expiry, i18n.language), badge: null }

  return {
    date: undefined,
    badge: (
      <Row>
        <Badge tone="warn" dot>
          {t('open.expires_soon', { day: nearDay(expiry, { language: i18n.language, now }) })}
        </Badge>
      </Row>
    ),
  }
}
