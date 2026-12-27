import type { ParseKeys } from 'i18next'
import { Trans, useTranslation } from 'react-i18next'

// A text of the invitation with its emails in bold. The names go in as values: whatever a company wrote stays text.
export function RichText({
  i18nKey,
  values,
  count,
}: {
  i18nKey: ParseKeys<'invite'>
  values: Record<string, string>
  count?: number
}) {
  const { t } = useTranslation('invite')

  return (
    <Trans
      t={t}
      i18nKey={i18nKey}
      values={values}
      {...(count !== undefined && { count })}
      components={{ strong: <strong /> }}
    />
  )
}
