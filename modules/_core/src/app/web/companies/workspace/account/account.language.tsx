import { isLanguage } from '@workampo/i18n/resolve-language'
import { Text } from '@workampo/ui/content'
import { Segmented } from '@workampo/ui/forms'
import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { useLanguageChoice } from '../../../_shared/i18n/i18n.language-choice.hook'
import { LANGUAGE_OPTIONS } from '../../../_shared/i18n/i18n.language-options'
import { CardRow } from '../../../_shared/layout/_shared/card-row'
import { Ends } from '../../../_shared/layout/_shared/ends'
import { Stack } from '../../../_shared/layout/_shared/stack'

// The same choice as the row of the user menu: both mark the language the app is in.
export function AccountLanguage() {
  const { t, i18n } = useTranslation(['account', 'common'])
  const { pending, choose } = useLanguageChoice()
  const help = useId()

  return (
    <CardRow>
      <Ends>
        <Stack gap="xs">
          <Text>{t('common:language.label')}</Text>
          <Text id={help} size="xs" tone="muted">
            {t('preferences.language_help')}
          </Text>
        </Stack>
        <Segmented
          label={t('common:language.label')}
          aria-describedby={help}
          options={LANGUAGE_OPTIONS}
          value={i18n.language}
          {...(pending && { busy: pending })}
          onValueChange={(next) => {
            if (isLanguage(next)) void choose(next)
          }}
        />
      </Ends>
    </CardRow>
  )
}
