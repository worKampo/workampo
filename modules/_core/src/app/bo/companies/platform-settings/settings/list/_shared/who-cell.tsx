import { Avatar, Text } from '@workampo/ui/content'
import { useTranslation } from 'react-i18next'
import type { SettingRow } from '#app/use-cases/companies/backoffice/platform-settings/list-settings/list-settings.hook'
import { Row } from '../../../../../../web/_shared/layout/_shared/row'
import { Stack } from '../../../../../../web/_shared/layout/_shared/stack'
import { HighlightedText } from '../../../../../../web/_shared/layout/highlight/highlight.text'
import { personName } from '../../../../../_shared/limits/_shared/setting-names.hook'

// For whom a setting is: everyone, or the company or the person of the exception, with the company it is in.
export function WhoCell({ row: { company, person }, query }: { row: SettingRow; query: string }) {
  const { t } = useTranslation('backoffice')
  const name = person ? personName(person) : company?.name
  if (name === undefined) return <>{t('platform_settings.everyone')}</>

  return (
    <Row>
      <Avatar kind={person ? 'person' : 'company'} name={name} />
      <Stack>
        <bdi>
          <HighlightedText text={name} query={query} />
        </bdi>
        {person && company && (
          <Text as="div" size="xs" tone="muted">
            {t('platform_settings.in_company', { company: company.name })}
          </Text>
        )}
      </Stack>
    </Row>
  )
}
