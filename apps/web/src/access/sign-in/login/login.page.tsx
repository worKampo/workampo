import { getRouteApi, useNavigate } from '@tanstack/react-router'
import { Button, buttonClassName } from '@workampo/ui/actions'
import { Text } from '@workampo/ui/content'
import { Banner } from '@workampo/ui/feedback'
import { Field, Form, Input } from '@workampo/ui/forms'
import { CardScreen } from '@workampo/ui/layout'
import { useTranslation } from 'react-i18next'
import { useDocumentTitle } from '../../../_shared/document-title/document-title'
import { LanguageSelect, useLanguageSelect } from '../language-select'
import { useLoginPage } from './login.hook'

const loginRoute = getRouteApi('/login')

export function LoginPage() {
  const { t } = useTranslation(['access', 'companies', 'api', 'common'])
  const navigate = useNavigate()
  const { error: googleError, returnTo } = loginRoute.useSearch()
  const page = useLoginPage({
    googleError,
    onCodeSent: (email) =>
      navigate({ to: '/login/code', state: { signInEmail: email, signInReturnTo: returnTo } }),
  })
  const language = useLanguageSelect()
  useDocumentTitle(t('login.title'))

  return (
    <CardScreen title={t('login.title')} header={<LanguageSelect {...language.select} />}>
      {language.failed && <Banner variant="negative">{t('common:errors.unexpected')}</Banner>}
      <Form onSubmit={page.submit}>
        <Field label={t('login.email_label')} error={page.messageKey && t(page.messageKey)}>
          {(control) => (
            <Input
              type="email"
              autoComplete="email"
              {...control}
              {...page.form.register('email')}
            />
          )}
        </Field>
        <Button type="submit" disabled={page.isPending}>
          {t('login.continue')}
        </Button>
      </Form>
      <Text size="xs" tone="muted" align="center">
        {t('login.or')}
      </Text>
      {/* A full navigation: Google's flow leaves the app and comes back to our callback. */}
      <a
        href={
          returnTo
            ? `/api/sessions/google?returnTo=${encodeURIComponent(returnTo)}`
            : '/api/sessions/google'
        }
        className={buttonClassName({ variant: 'secondary' })}
      >
        {t('login.google')}
      </a>
    </CardScreen>
  )
}
