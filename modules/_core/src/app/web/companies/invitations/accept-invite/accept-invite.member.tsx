import { buttonClassName } from '@workampo/ui/actions'
import { Text } from '@workampo/ui/content'
import { useTranslation } from 'react-i18next'
import type { OpenedLink } from '#app/use-cases/companies/invitations/open-link/open-link.hook'
import { InviteCard } from './_shared/invite-card'
import { RichText } from './_shared/rich-text'

export function MemberNotice({
  link: { companyName: company, url },
  mine,
}: {
  link: Extract<OpenedLink, { state: 'member' }>
  mine: string
}) {
  const { t } = useTranslation('invite')

  return (
    <InviteCard company={company} heading={t('member.title', { company })} account focusTitle>
      <Text>
        <RichText i18nKey="member.text" values={{ mine }} />
      </Text>
      {/* A full load: the company may be on an address of its own. */}
      <a href={url} className={buttonClassName({ size: 'long' })}>
        {t('member.go', { company })}
      </a>
      <Text size="xs" tone="muted">
        {t('member.help')}
      </Text>
    </InviteCard>
  )
}
