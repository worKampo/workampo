import { useNavigate, useRouter } from '@tanstack/react-router'
import { APP_NAME } from '@workampo/i18n'
import { Button } from '@workampo/ui/actions'
import { Text } from '@workampo/ui/content'
import { Banner } from '@workampo/ui/feedback'
import { useTranslation } from 'react-i18next'
import { errorKeyOf } from '#app/use-cases/_shared/error-key/error-key'
import { useStartCodeSignIn } from '#app/use-cases/access/sign-in/start-code/start-code.hook'
import type { OpenedLink } from '#app/use-cases/companies/invitations/open-link/open-link.hook'
import { InviteCard } from './_shared/invite-card'
import { useInviteExpiry } from './_shared/invite-expiry'
import { invitePath } from './_shared/invite-path'
import { InvitedAccesses } from './_shared/invited-accesses'
import { keepPress } from './_shared/pressed-accept'
import { RichText } from './_shared/rich-text'

// Without a session: accepting starts with a code to the email invited.
export function GuestInvitation({
  link: { companyName: company, invitedBy, email, accesses, expiresAt },
  token,
}: {
  link: Extract<OpenedLink, { state: 'open' }>
  token: string
}) {
  const { t } = useTranslation(['invite', 'companies', 'access', 'api', 'common'])
  const navigate = useNavigate()
  const { storage } = useRouter().options.context.browser
  const startCode = useStartCodeSignIn()
  const isBusy = startCode.isPending || startCode.isSuccess
  const { date, badge } = useInviteExpiry(expiresAt)

  const acceptAndContinue = () => {
    if (isBusy) return
    startCode.mutate(
      { email },
      {
        onSuccess: () => {
          keepPress(storage, token)
          void navigate({
            to: '/login/code',
            state: { signInEmail: email, signInReturnTo: invitePath(token) },
          })
        },
      },
    )
  }

  return (
    <InviteCard company={company}>
      <Text>
        <RichText
          i18nKey="open.guest"
          count={accesses.length}
          values={{ inviter: invitedBy ?? company, email }}
        />
      </Text>
      <InvitedAccesses company={company} accesses={accesses} />
      {startCode.error && <Banner variant="negative">{t(errorKeyOf(startCode.error))}</Banner>}
      <Button onClick={acceptAndContinue} aria-busy={isBusy || undefined}>
        {t('open.continue')}
      </Button>
      <Text size="xs" tone="muted">
        {date
          ? t('open.code_help_until', { appName: APP_NAME, date })
          : t('open.code_help', { appName: APP_NAME })}
      </Text>
      {badge}
    </InviteCard>
  )
}
