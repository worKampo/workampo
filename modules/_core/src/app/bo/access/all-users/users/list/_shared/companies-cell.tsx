import { Avatar, Text } from '@workampo/ui/content'
import { useTranslation } from 'react-i18next'
import type { UserRow } from '#app/use-cases/access/backoffice/list-all-users/list-all-users.hook'
import { Hint } from '../../../../../../web/_shared/layout/_shared/hint'
import { Row } from '../../../../../../web/_shared/layout/_shared/row'
import { Stack } from '../../../../../../web/_shared/layout/_shared/stack'
import { CompanyRole } from '../../_shared/company-role'

// The first company of an account by name, with how many more it has, and its role there.
export function CompaniesCell({ row: { company, companies } }: { row: UserRow }) {
  const { t } = useTranslation('backoffice')
  if (!company) return <Text tone="muted">{t('users.no_companies')}</Text>
  const more = companies - 1

  return (
    <Row>
      <Avatar kind="company" name={company.name} />
      <Stack>
        <span>
          <bdi>{company.name}</bdi>
          {more > 0 && (
            <>
              {' '}
              <Hint content={t('users.more_companies', { count: more })}>+{more}</Hint>
            </>
          )}
        </span>
        <CompanyRole roleKey={company.roleKey} />
      </Stack>
    </Row>
  )
}
