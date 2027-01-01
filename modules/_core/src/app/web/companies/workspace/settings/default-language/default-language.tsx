import type { Language } from '@workampo/i18n'
import { isLanguage } from '@workampo/i18n/resolve-language'
import { Text } from '@workampo/ui/content'
import { ChangeNotice, Segmented } from '@workampo/ui/forms'
import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { LANGUAGE_OPTIONS } from '../../../../_shared/i18n/i18n.language-options'
import { CardRow } from '../../../../_shared/layout/_shared/card-row'
import { Ends } from '../../../../_shared/layout/_shared/ends'
import { Stack } from '../../../../_shared/layout/_shared/stack'
import { useDefaultLanguage } from './default-language.hook'

// The language of whoever has chosen none in their account.
export function DefaultLanguage({ slug, language }: { slug: string; language: Language }) {
  const { t } = useTranslation(['settings', 'common'])
  const { busy, isTheirs, choose } = useDefaultLanguage(slug)
  const help = useId()
  const notice = useId()

  return (
    <CardRow>
      <Stack grow>
        <Ends>
          <Stack gap="xs">
            <Text>{t('language.label')}</Text>
            <Text id={help} size="xs" tone="muted">
              {t('language.help')}
            </Text>
          </Stack>
          <Segmented
            label={t('language.label')}
            aria-describedby={isTheirs ? `${help} ${notice}` : help}
            options={LANGUAGE_OPTIONS}
            value={language}
            {...(busy && { busy })}
            onValueChange={(next) => {
              if (isLanguage(next)) void choose(next)
            }}
          />
        </Ends>
        <ChangeNotice id={notice}>{isTheirs && t('common:save.conflict_picked')}</ChangeNotice>
      </Stack>
    </CardRow>
  )
}
