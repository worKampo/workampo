import { getRouteApi, useNavigate } from '@tanstack/react-router'
import { Button, buttonClassName } from '@workampo/ui/actions'
import { LabelledDivider, Text } from '@workampo/ui/content'
import { Banner } from '@workampo/ui/feedback'
import { Field, Form, Input } from '@workampo/ui/forms'
import { CardScreen } from '@workampo/ui/layout'
import { useTranslation } from 'react-i18next'
import { useDocumentTitle } from '../../../_shared/document-title/document-title'
import { useLegalText } from '../../../_shared/legal-footer/legal-text'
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
  const legal = useLegalText(true)
  useDocumentTitle(t('login.title'))

  return (
    <CardScreen
      title={t('login.title')}
      actions={<LanguageSelect {...language.select} />}
      legal={legal}
    >
      {language.failed && <Banner variant="negative">{t('common:errors.unexpected')}</Banner>}
      <Text tone="muted">{t('login.subtitle')}</Text>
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
      <LabelledDivider>{t('login.or')}</LabelledDivider>
      {/* A full navigation: Google's flow leaves the app and comes back to our callback. */}
      <a
        href={
          returnTo
            ? `/api/sessions/google?returnTo=${encodeURIComponent(returnTo)}`
            : '/api/sessions/google'
        }
        className={buttonClassName({ variant: 'secondary' })}
      >
        <GoogleIcon />
        {t('login.google')}
      </a>
    </CardScreen>
  )
}

// The brand's colours are fixed by Google's guidelines, so they stay outside the tokens.
function GoogleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M45 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h11.8c-.5 2.7-2 5-4.4 6.6v5.5h7.1c4.2-3.9 6.5-9.6 6.5-16.1z"
      />
      <path
        fill="#34A853"
        d="M24 46c5.9 0 10.9-2 14.5-5.4l-7.1-5.5c-2 1.3-4.5 2.1-7.4 2.1-5.7 0-10.6-3.9-12.3-9.1H4.4v5.7C8 41 15.4 46 24 46z"
      />
      <path
        fill="#FBBC05"
        d="M11.7 28.1c-.4-1.3-.7-2.7-.7-4.1s.3-2.8.7-4.1v-5.7H4.4C2.9 17.2 2 20.5 2 24s.9 6.8 2.4 9.8l7.3-5.7z"
      />
      <path
        fill="#EA4335"
        d="M24 10.8c3.2 0 6.1 1.1 8.4 3.3l6.3-6.3C34.9 4.2 29.9 2 24 2 15.4 2 8 7 4.4 14.2l7.3 5.7c1.7-5.2 6.6-9.1 12.3-9.1z"
      />
    </svg>
  )
}
