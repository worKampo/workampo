import { useNavigate } from '@tanstack/react-router'
import { Button } from '@workampo/ui/actions'
import { Text } from '@workampo/ui/content'
import { Field, Form, Input } from '@workampo/ui/forms'
import { useTranslation } from 'react-i18next'
import { errorKey } from '#app/use-cases/_shared/error-key/error-key'
import { useLoginPage } from '../../../../web/access/sign-in/login/login.hook'
import { NotStaff } from '../_shared/not-staff'
import { SignInCard } from '../_shared/sign-in-card'

export function LoginPage() {
  const { t } = useTranslation(['access', 'backoffice', 'companies', 'api', 'common'])
  const navigate = useNavigate()
  const page = useLoginPage({
    googleError: undefined,
    onCodeSent: (email) => navigate({ to: '/login/code', state: { signInEmail: email } }),
  })
  if (page.messageKey === errorKey('access.not_staff'))
    return <NotStaff onOtherEmail={page.reset} />

  return (
    <SignInCard title={t('backoffice:login.title')}>
      <Text tone="muted">{t('backoffice:login.subtitle')}</Text>
      <Form onSubmit={page.submit}>
        <Field label={t('login.email_label')} error={page.messageKey && t(page.messageKey)}>
          {(control) => (
            <Input
              type="email"
              autoComplete="email"
              placeholder={t('login.email_placeholder')}
              {...control}
              {...page.form.register('email')}
            />
          )}
        </Field>
        <Button type="submit" disabled={page.isPending}>
          {t('login.continue')}
        </Button>
      </Form>
    </SignInCard>
  )
}
