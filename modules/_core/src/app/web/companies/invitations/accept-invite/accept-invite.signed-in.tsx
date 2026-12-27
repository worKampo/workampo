import { useRouter } from '@tanstack/react-router'
import { Button } from '@workampo/ui/actions'
import { Text } from '@workampo/ui/content'
import { Banner } from '@workampo/ui/feedback'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import type { OpenedLink } from '#app/use-cases/companies/invitations/open-link/open-link.hook'
import { InviteCard } from './_shared/invite-card'
import { useInviteExpiry } from './_shared/invite-expiry'
import { InvitedAccesses } from './_shared/invited-accesses'
import { takePress } from './_shared/pressed-accept'
import { RichText } from './_shared/rich-text'
import { useAcceptInvite } from './accept-invite.hook'

// With the session of the person invited: one press and they are in.
export function SignedInInvitation({
  link: { companyName: company, invitedBy, email, accesses, expiresAt },
  token,
}: {
  link: Extract<OpenedLink, { state: 'open' }>
  token: string
}) {
  const { t } = useTranslation(['invite', 'companies', 'access', 'api', 'common'])
  const { storage } = useRouter().options.context.browser
  const { accept, isBusy, messageKey } = useAcceptInvite(token)
  const { date, badge } = useInviteExpiry(expiresAt)

  // Back from the code: they had already pressed the button, in this tab. The press is there only once.
  useEffect(() => {
    if (takePress(storage, token)) accept()
  }, [storage, token, accept])

  return (
    <InviteCard company={company} account>
      <Text>
        <RichText
          i18nKey="open.signed_in"
          count={accesses.length}
          values={{ inviter: invitedBy ?? company }}
        />
      </Text>
      <InvitedAccesses company={company} accesses={accesses} />
      {messageKey && <Banner variant="negative">{t(messageKey)}</Banner>}
      <Button onClick={() => !isBusy && accept()} aria-busy={isBusy || undefined}>
        {t('open.accept')}
      </Button>
      <Text size="xs" tone="muted">
        {date ? (
          <RichText i18nKey="open.signed_in_help_until" values={{ email, company, date }} />
        ) : (
          <RichText i18nKey="open.signed_in_help" values={{ email, company }} />
        )}
      </Text>
      {badge}
    </InviteCard>
  )
}
