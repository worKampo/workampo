import { Link } from '@tanstack/react-router'
import { APP_NAME } from '@workampo/i18n'
import { buttonClassName } from '@workampo/ui/actions'
import { Text } from '@workampo/ui/content'
import { useTranslation } from 'react-i18next'
import { InviteCard } from './_shared/invite-card'

// A link that leads nowhere, used or never good. It names no company.
export function LostLink({ state }: { state: 'broken' | 'invalid' }) {
  const { t } = useTranslation('invite')

  return (
    <InviteCard heading={t(`${state}.title`)} focusTitle>
      <Text>{t(`${state}.text`)}</Text>
      {state === 'invalid' && <Text>{t('invalid.used', { appName: APP_NAME })}</Text>}
      <Link to="/home" className={buttonClassName({ variant: 'secondary' })}>
        {t('page.enter_app', { appName: APP_NAME })}
      </Link>
    </InviteCard>
  )
}
