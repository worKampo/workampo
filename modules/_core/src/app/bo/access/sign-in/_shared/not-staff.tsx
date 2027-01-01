import { Button } from '@workampo/ui/actions'
import { Text } from '@workampo/ui/content'
import { useTranslation } from 'react-i18next'
import { SignInCard } from './sign-in-card'

// An email that is not of the team, with or without an account in the app: the same words (@id:access-335-2).
export function NotStaff({ onOtherEmail }: { onOtherEmail: () => void }) {
  const { t } = useTranslation(['backoffice', 'access'])

  return (
    <SignInCard title={t('backoffice:not_staff.title')} tab={t('backoffice:not_staff.title')}>
      <div role="status">
        <Text tone="muted">{t('backoffice:not_staff.body')}</Text>
      </div>
      <Button variant="secondary" onClick={onOtherEmail}>
        {t('access:code.other_email')}
      </Button>
    </SignInCard>
  )
}
