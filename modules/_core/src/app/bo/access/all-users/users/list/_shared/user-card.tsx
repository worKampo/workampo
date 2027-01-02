import { Text } from '@workampo/ui/content'
import { useTranslation } from 'react-i18next'
import type { UserRow } from '#app/use-cases/access/backoffice/list-all-users/list-all-users.hook'
import { Row } from '../../../../../../web/_shared/layout/_shared/row'
import { Stack } from '../../../../../../web/_shared/layout/_shared/stack'
import { UserCell } from './user-cell'
import { UserState } from './user-state'

// An account on a phone: whose it is and, under it, how it is and its company, or how many.
export function UserCard({
  row,
  href,
  onOpen,
}: {
  row: UserRow
  href: string
  onOpen: () => void
}) {
  const { t } = useTranslation('backoffice')
  const { company, companies } = row
  const only = companies === 1 ? company?.name : undefined

  return (
    <Stack gap="sm">
      <UserCell row={row} query="" href={href} onOpen={onOpen} />
      <Text as="div" size="xs" tone="muted">
        <Row wrap>
          <UserState row={row} />
          {company ? (
            <bdi>{only ?? t('users.companies_count', { count: companies })}</bdi>
          ) : (
            t('users.no_companies')
          )}
        </Row>
      </Text>
    </Stack>
  )
}
