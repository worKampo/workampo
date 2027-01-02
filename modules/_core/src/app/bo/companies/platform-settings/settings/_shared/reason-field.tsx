import { Field, Textarea } from '@workampo/ui/forms'
import { useTranslation } from 'react-i18next'
import { REASON_MAX_LENGTH } from '#domain/companies/platform-settings/_shared/change-reason'

// Why a limit changes, always asked: only the history of the backoffice shows it.
export function ReasonField({
  value,
  onChange,
}: {
  value: string
  onChange: (reason: string) => void
}) {
  const { t } = useTranslation('backoffice')

  return (
    <Field
      label={t('platform_settings.form.reason')}
      help={t('platform_settings.form.reason_help')}
    >
      {(control) => (
        <Textarea
          {...control}
          rows={2}
          dir="auto"
          required
          maxLength={REASON_MAX_LENGTH}
          placeholder={t('platform_settings.form.reason_placeholder')}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </Field>
  )
}
