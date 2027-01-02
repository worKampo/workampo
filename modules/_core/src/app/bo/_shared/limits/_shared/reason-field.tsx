import { Field, Textarea } from '@workampo/ui/forms'
import { useTranslation } from 'react-i18next'
import { REASON_MAX_LENGTH } from '#domain/companies/platform-settings/_shared/change-reason'

// Why a limit changes, always asked: only the history of the backoffice shows it. `readBy`: who reads it too, when it is
// the answer to what they asked for.
export function ReasonField({
  value,
  readBy,
  onChange,
}: {
  value: string
  readBy?: 'company' | 'person'
  onChange: (reason: string) => void
}) {
  const { t } = useTranslation('backoffice')

  return (
    <Field
      label={t('platform_settings.form.reason')}
      help={t(
        readBy ? `platform_settings.keep.reason_${readBy}` : 'platform_settings.form.reason_help',
      )}
    >
      {(control) => (
        <Textarea
          {...control}
          rows={2}
          dir="auto"
          required
          maxLength={REASON_MAX_LENGTH}
          placeholder={t(
            readBy
              ? 'platform_settings.keep.placeholder'
              : 'platform_settings.form.reason_placeholder',
          )}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </Field>
  )
}
