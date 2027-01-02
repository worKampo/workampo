import { Text } from '@workampo/ui/content'
import { useTranslation } from 'react-i18next'
import type { CompanyRow } from '#app/use-cases/companies/backoffice/list-all-companies/list-all-companies.hook'
import { Stack } from '../../../../../../web/_shared/layout/_shared/stack'
import { HighlightedText } from '../../../../../../web/_shared/layout/highlight/highlight.text'
import { UsersLink } from '../../_shared/users-link'

// Whose the company is, with their email: the first line opens their account, over the people of the company.
export function OwnerCell({ row: { id, owner }, query }: { row: CompanyRow; query: string }) {
  const { t } = useTranslation('backoffice')
  if (!owner) return t('companies.no_owner')

  const email = <HighlightedText text={owner.email} query={query} />

  return (
    <Stack>
      <span>
        <UsersLink companyId={id} userId={owner.id}>
          <bdi>{owner.name || email}</bdi>
        </UsersLink>
      </span>
      {owner.name && (
        <Text as="div" size="xs" tone="muted">
          {email}
        </Text>
      )}
    </Stack>
  )
}
