import { useNavigate } from '@tanstack/react-router'
import { Button } from '@workampo/ui/actions'
import { Text } from '@workampo/ui/content'
import { Banner } from '@workampo/ui/feedback'
import { Field, Form, Input } from '@workampo/ui/forms'
import { CardScreen } from '@workampo/ui/layout'
import { Trans, useTranslation } from 'react-i18next'
import { useDocumentTitle } from '../../../_shared/document-title/document-title'
import { useLegalText } from '../../../_shared/legal-footer/legal-text'
import { RouterTextLink } from '../../../_shared/router/router-text-link'
import { LanguageSelect, useLanguageSelect } from '../language-select'
import { useCodePage } from './code.hook'

export function CodeForm({ email, returnTo }: { email: string; returnTo?: string | undefined }) {
  const { t } = useTranslation(['access', 'companies', 'api', 'common'])
  const navigate = useNavigate()
  const page = useCodePage({
    email,
    onSignedIn: () => (returnTo ? navigate({ href: returnTo }) : navigate({ to: '/' })),
  })
  const language = useLanguageSelect()
  const legal = useLegalText(true)
  useDocumentTitle(t('code.title'))

  return (
    <CardScreen
      title={t('code.title')}
      actions={<LanguageSelect {...language.select} />}
      legal={legal}
    >
      {language.failed && <Banner variant="negative">{t('common:errors.unexpected')}</Banner>}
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
        <RouterTextLink to="/login" search={returnTo ? { returnTo } : {}}>
          {t('code.other_email')}
        </RouterTextLink>
      </Text>
    </CardScreen>
  )
}
