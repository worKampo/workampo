import { Text } from '@workampo/ui/content'
import { useTranslation } from 'react-i18next'
import type { OpenedLink } from '#app/use-cases/companies/invitations/open-link/open-link.hook'
import { mediumDate } from '../../../_shared/short-date/short-date'
import { InviteCard } from './_shared/invite-card'

export function ExpiredNotice({ link }: { link: Extract<OpenedLink, { state: 'expired' }> }) {
  const { t, i18n } = useTranslation('invite')
  const { companyName: company, invitedBy } = link
  const date = mediumDate(new Date(link.expiresAt), i18n.language)

  return (
    <InviteCard company={company} heading={t('expired.title')} focusTitle>
      <Text>
        {invitedBy
          ? t('expired.text', { inviter: invitedBy, company, date })
          : t('expired.text_nobody', { company, date })}
      </Text>
      <Text>{t('expired.ask', { inviter: invitedBy ?? company })}</Text>
    </InviteCard>
  )
}
