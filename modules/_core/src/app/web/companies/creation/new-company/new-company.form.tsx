import { Link, useNavigate } from '@tanstack/react-router'
import { Button, buttonClassName } from '@workampo/ui/actions'
import { Banner } from '@workampo/ui/feedback'
import { Field, Form, FormActions, Input, Segmented } from '@workampo/ui/forms'
import { Controller, useWatch } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { useCompanyAddress } from '#app/use-cases/companies/creation/address/address.hook'
import { SLUG_MAX } from '#domain/_shared/slug/slug'
import { LANGUAGE_OPTIONS } from '../../../_shared/i18n/i18n.language-options'
import { inAppPath } from '../../../_shared/router/in-app-path/in-app-path'
import { useNewCompanyPage } from './new-company.hook'

const SLUG_MESSAGES = {
  available: { success: 'new_company.available', error: undefined },
  taken: { success: undefined, error: 'new_company.unavailable' },
  reserved: { success: undefined, error: 'new_company.reserved' },
  invalid: { success: undefined, error: 'new_company.invalid_format' },
  checking: { success: undefined, error: undefined },
} as const

export function NewCompanyForm() {
  const { t, i18n } = useTranslation(['creation', 'companies', 'access', 'api', 'common'])
  const navigate = useNavigate()
  const page = useNewCompanyPage({
    language: i18n.resolvedLanguage,
    onCreated: (url) => {
      const path = inAppPath(url)
      if (path) navigate({ href: path })
      else window.location.assign(url)
    },
  })
  const slugMessage = SLUG_MESSAGES[page.slugStatus ?? 'checking']
  const errors = page.fieldErrorKeys
  const address = useCompanyAddress().data
  const slug = useWatch({ control: page.form.control, name: 'slug' })
  const slugError = errors.slug ?? (slugMessage.error && `creation:${slugMessage.error}`)

  return (
    <Form onSubmit={page.submit}>
      {page.messageKey && (
        <Banner variant="negative" ref={page.banner}>
          {t(page.messageKey)}
        </Banner>
      )}
      <Field label={t('new_company.name')} error={errors.name && t(errors.name)}>
        {(control) => (
          <Input
            autoComplete="organization"
            maxLength={80}
            dir="auto"
            required
            aria-required
            {...control}
            {...page.form.register('name')}
          />
        )}
      </Field>
      <Field
        label={t('new_company.url')}
        {...(address ? { address: { before: address.before, slug, after: address.after } } : {})}
        hint={t('new_company.url_hint')}
        success={slugMessage.success && t(slugMessage.success)}
        error={slugError && t(slugError)}
      >
        {(control) => (
          <Input
            required
            aria-required
            spellCheck={false}
            autoCapitalize="none"
            autoCorrect="off"
            autoComplete="off"
            maxLength={SLUG_MAX}
            {...control}
            {...page.form.register('slug')}
          />
        )}
      </Field>
      <Field label={t('new_company.language')} help={t('new_company.language_hint')} group>
        {(control) => (
          <Controller
            control={page.form.control}
            name="defaultLanguage"
            render={({ field }) => (
              <Segmented
                label={t('new_company.language')}
                aria-describedby={control['aria-describedby']}
                value={field.value}
                onValueChange={(next) => {
                  const chosen = LANGUAGE_OPTIONS.find((option) => option.value === next)
                  if (chosen) field.onChange(chosen.value)
                }}
                options={LANGUAGE_OPTIONS}
              />
            )}
          />
        )}
      </Field>
      {page.askUserName && (
        <Field label={t('new_company.your_name')} error={errors.userName && t(errors.userName)}>
          {(control) => (
            <Input
              autoComplete="name"
              maxLength={80}
              required
              aria-required
              {...control}
              {...page.form.register('userName')}
            />
          )}
        </Field>
      )}
      <FormActions>
        <Link to="/companies" className={buttonClassName({ variant: 'secondary' })}>
          {t('new_company.back_to_companies')}
        </Link>
        {/* Not disabled: a disabled button drops the focus; the hook ignores a second submit. */}
        <Button
          type="submit"
          aria-busy={page.isPending || undefined}
          aria-disabled={page.isPending || undefined}
        >
          {t(page.isPending ? 'new_company.submitting' : 'new_company.submit')}
        </Button>
      </FormActions>
    </Form>
  )
}
