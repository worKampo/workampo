import { Link, useNavigate } from '@tanstack/react-router'
import { Button, buttonClassName } from '@workampo/ui/actions'
import { Text } from '@workampo/ui/content'
import { Banner } from '@workampo/ui/feedback'
import { useTranslation } from 'react-i18next'
import { errorKeyOf } from '#app/use-cases/_shared/error-key/error-key'
import type { OpenedLink } from '#app/use-cases/companies/invitations/open-link/open-link.hook'
import { useAccountSignOut } from '../../../_shared/account-menu/account-menu.account-sign-out.hook'
import { InviteCard } from './_shared/invite-card'
import { invitePath } from './_shared/invite-path'
import { RichText } from './_shared/rich-text'

// Signed in as someone else: nothing is accepted. The first button changes the session for the email invited.
export function OtherEmailNotice({
  link: { companyName: company, invitedBy, email },
  mine,
  token,
}: {
  link: Extract<OpenedLink, { state: 'other_email' }>
  mine: string
  token: string
}) {
  const { t } = useTranslation(['invite', 'companies', 'access', 'api', 'common'])
  const navigate = useNavigate()
  const signOut = useAccountSignOut()
  const inviter = invitedBy ?? company
  const isBusy = signOut.isPending || signOut.isSuccess

  // The email and the way back travel in memory: neither goes in an address.
  const enterAsInvited = () => {
    if (isBusy) return
    signOut.mutate(undefined, {
      onSuccess: () =>
        void navigate({
          to: '/login',
          state: { signInEmail: email, signInReturnTo: invitePath(token) },
        }),
    })
  }

  return (
    <InviteCard company={company} heading={t('other_email.title')} account focusTitle>
      <Text>
        <RichText i18nKey="other_email.text" values={{ inviter, email, mine }} />
      </Text>
      {signOut.error && <Banner variant="negative">{t(errorKeyOf(signOut.error))}</Banner>}
      <Button size="long" onClick={enterAsInvited} aria-busy={isBusy || undefined}>
        {t('other_email.switch', { email })}
      </Button>
      <Link to="/companies" className={buttonClassName({ variant: 'secondary', size: 'long' })}>
        {t('other_email.stay', { mine })}
      </Link>
      <Text size="xs" tone="muted">
        {t('other_email.help', { inviter })}
      </Text>
    </InviteCard>
  )
}
