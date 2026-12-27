import { zodResolver } from '@hookform/resolvers/zod'
import { Button } from '@workampo/ui/actions'
import { Text } from '@workampo/ui/content'
import { Banner } from '@workampo/ui/feedback'
import { Field, Form, Input } from '@workampo/ui/forms'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { errorKey, errorKeyOf } from '#app/use-cases/_shared/error-key/error-key'
import { updateNameFormSchema } from '#app/use-cases/access/session/update-me/update-me.form'
import { useUpdateMe } from '#app/use-cases/access/session/update-me/update-me.hook'
import type { OpenedLink } from '#app/use-cases/companies/invitations/open-link/open-link.hook'
import { InviteCard } from './_shared/invite-card'
import { useInviteExpiry } from './_shared/invite-expiry'
import { useAcceptInvite } from './accept-invite.hook'

// An account with no name, new or not: the team would see only an email. Its button saves the name and accepts, so
// leaving before leaves the invitation as it was.
export function NameStep({
  link: { companyName: company, expiresAt },
  token,
}: {
  link: Extract<OpenedLink, { state: 'open' }>
  token: string
}) {
  const { t } = useTranslation(['invite', 'companies', 'access', 'api', 'common'])
  const { date, badge } = useInviteExpiry(expiresAt)
  const updateMe = useUpdateMe()
  const { accept, isBusy, messageKey } = useAcceptInvite(token)
  const form = useForm({
    resolver: zodResolver(updateNameFormSchema),
    defaultValues: { name: '' },
  })
  const isSending = updateMe.isPending || isBusy
  const failure = updateMe.error ? errorKeyOf(updateMe.error) : messageKey

  const submit = form.handleSubmit(({ name }) => {
    if (!isSending) updateMe.mutate({ name }, { onSuccess: accept })
  })

  return (
    <InviteCard company={company} heading={t('name.title')}>
      <Text>{t('name.text', { company })}</Text>
      <Form onSubmit={submit}>
        {failure && <Banner variant="negative">{t(failure)}</Banner>}
        <Field
          label={t('name.label')}
          error={form.formState.errors.name && t(errorKey('companies.user_name_required'))}
        >
          {(control) => (
            <Input
              autoComplete="name"
              placeholder={t('name.placeholder')}
              maxLength={80}
              dir="auto"
              required
              aria-required
              {...control}
              {...form.register('name')}
            />
          )}
        </Field>
        <Button type="submit" size="long" aria-busy={isSending || undefined}>
          {t('name.submit', { company })}
        </Button>
      </Form>
      {date && (
        <Text size="xs" tone="muted">
          {t('name.until', { date })}
        </Text>
      )}
      {badge}
    </InviteCard>
  )
}
