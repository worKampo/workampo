import { getRouteApi, useNavigate, useRouter } from '@tanstack/react-router'
import { Button, buttonClassName } from '@workampo/ui/actions'
import { LabelledDivider, Text } from '@workampo/ui/content'
import { Field, Form, Input } from '@workampo/ui/forms'
import { CardScreen, CardScreenClose } from '@workampo/ui/layout'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { safeReturnTo } from '#domain/access/sign-in/return-to/return-to'
import { useDocumentTitle } from '../../../_shared/document-title/document-title'
import {
  forgetInvitation,
  isInvitationPath,
  KEPT_INVITATION_PATH,
  keepInvitation,
  keptInvitation,
} from '../../../_shared/invitation-way-back'
import { LanguageSelect, useLanguageSelect } from '../../../_shared/language-select'
import { useLegalText } from '../../../_shared/legal-text'
import { useLoginPage } from './login.hook'
import { LoginIcons } from './login-icons'

const loginRoute = getRouteApi('/login')

export function LoginPage() {
  const { t } = useTranslation(['access', 'companies', 'api', 'common'])
  const navigate = useNavigate()
  const router = useRouter()
  const { error: googleError, returnTo: asked } = loginRoute.useSearch()
  // Read once, on arrival: while the next page loads, the current location already lacks it.
  const [{ signInEmail, signInReturnTo }] = useState(() => router.state.location.state)
  const { storage } = router.options.context.browser
  // Google's error comes back with nothing but its code: the invitation it left from is the one this tab kept.
  const [kept] = useState(() => (googleError ? keptInvitation(storage) : undefined))
  const returnTo = asked ?? safeReturnTo(signInReturnTo) ?? kept
  const page = useLoginPage({
    googleError,
    email: signInEmail,
    onCodeSent: (email) =>
      navigate({ to: '/login/code', state: { signInEmail: email, signInReturnTo: returnTo } }),
  })
  const invitation = returnTo && isInvitationPath(returnTo) ? returnTo : undefined
  const googleReturnTo = invitation ? KEPT_INVITATION_PATH : returnTo
  const language = useLanguageSelect()
  const legal = useLegalText(true)
  useDocumentTitle(t('login.title'))

  return (
    <CardScreen
      title={t('login.title')}
      dot
      actions={<LanguageSelect {...language} />}
      legal={legal}
    >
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
          googleReturnTo
            ? `/api/sessions/google?returnTo=${encodeURIComponent(googleReturnTo)}`
            : '/api/sessions/google'
        }
        onClick={() => {
          if (invitation) keepInvitation(storage, invitation)
          else forgetInvitation(storage)
        }}
        className={buttonClassName({ variant: 'secondary' })}
      >
        {LoginIcons.google}
        {t('login.google')}
      </a>
      <CardScreenClose href="/" label={t('common:drawer.close')} />
    </CardScreen>
  )
}
