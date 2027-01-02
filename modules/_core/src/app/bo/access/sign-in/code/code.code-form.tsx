import { useNavigate } from '@tanstack/react-router'
import { Button } from '@workampo/ui/actions'
import { Text } from '@workampo/ui/content'
import { Field, Form, Input } from '@workampo/ui/forms'
import { Trans, useTranslation } from 'react-i18next'
import { errorKey } from '#app/use-cases/_shared/error-key/error-key'
import { RouterTextLink } from '../../../../web/_shared/router/_shared/router-text-link'
import { useCodePage } from '../../../../web/access/sign-in/code/code.hook'
import { NotStaff } from '../_shared/not-staff'
import { SignInCard } from '../_shared/sign-in-card'

export function CodeForm({ email }: { email: string }) {
  const { t } = useTranslation(['access', 'companies', 'api', 'common'])
  const navigate = useNavigate()
  const page = useCodePage({ email, onSignedIn: () => navigate({ to: '/home' }) })
  // Someone who left the team between the email and the code.
  if (page.messageKey === errorKey('access.not_staff'))
    return <NotStaff onOtherEmail={() => navigate({ to: '/login' })} />

  return (
    <SignInCard title={t('code.title')} tab={t('code.title')}>
      <Text>
        <Trans
          t={t}
          i18nKey="code.sent_to"
          values={{ email }}
          components={{ strong: <strong /> }}
        />
      </Text>
      <Form onSubmit={page.submit}>
        <Field
          label={t('code.code_label')}
          error={page.messageKey && t(page.messageKey)}
          help={page.isResent ? t('code.resent') : undefined}
        >
          {(control) => (
            <Input
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              {...control}
              {...page.form.register('code')}
            />
          )}
        </Field>
        <Button type="submit" disabled={page.isVerifying}>
          {t('code.submit')}
        </Button>
        {/* Not while a code is being checked: resetting that check would drop its navigation. */}
        <Button
          variant="secondary"
          onClick={page.resendCode}
          disabled={page.isResending || page.isVerifying}
        >
          {t('code.resend')}
        </Button>
      </Form>
      <Text align="center">
        <RouterTextLink to="/login">{t('code.other_email')}</RouterTextLink>
      </Text>
    </SignInCard>
  )
}
