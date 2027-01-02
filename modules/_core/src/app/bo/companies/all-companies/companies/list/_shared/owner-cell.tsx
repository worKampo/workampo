import { Text } from '@workampo/ui/content'
import { useTranslation } from 'react-i18next'
import type { CompanyRow } from '#app/use-cases/companies/backoffice/list-all-companies/list-all-companies.hook'
import { Stack } from '../../../../../../web/_shared/layout/_shared/stack'
import { HighlightedText } from '../../../../../../web/_shared/layout/highlight/highlight.text'

// Whose the company is, with their email. Not a link: the accounts have no page here yet.
export function OwnerCell({ owner, query }: { owner: CompanyRow['owner']; query: string }) {
  const { t } = useTranslation('backoffice')
  if (!owner) return t('companies.no_owner')

  const email = <HighlightedText text={owner.email} query={query} />

  return (
    <Stack>
      <bdi>{owner.name || email}</bdi>
      {owner.name && (
        <Text as="div" size="xs" tone="muted">
          {email}
        </Text>
      )}
    </Stack>
  )
}
