import { Avatar, CardList, Text } from '@workampo/ui/content'
import { useTranslation } from 'react-i18next'
import type { UserRecord } from '#app/use-cases/access/backoffice/user-record/user-record.hook'
import { Badge } from '../../../../../web/_shared/layout/_shared/badge'
import { CardRow } from '../../../../../web/_shared/layout/_shared/card-row'
import { Ends } from '../../../../../web/_shared/layout/_shared/ends'
import { Row } from '../../../../../web/_shared/layout/_shared/row'
import { Stack } from '../../../../../web/_shared/layout/_shared/stack'
import { RecordLink } from '../../../../../web/_shared/record/_shared/record-link'
import { RecordName } from '../../../../../web/_shared/record/_shared/record-name'
import { RecordSection } from '../../../../../web/_shared/record/record-section/record-section'
import { CompanyRole } from '../_shared/company-role'

// The companies an account is in, each with its role there: the whole line opens the company.
export function RecordCompanies({ companies }: { companies: UserRecord['companies'] }) {
  const { t } = useTranslation('backoffice')

  return (
    <RecordSection title={t('users.list.companies')}>
      {companies.length === 0 ? (
        <Text tone="muted">{t('users.record.no_companies')}</Text>
      ) : (
        <CardList>
          {companies.map(({ id, altKey, name, roleKey, isSuspended }) => (
            <CardRow key={id} linked>
              <Ends>
                <Row gap="md">
                  <Avatar kind="company" name={name} />
                  <Stack>
                    {/* The backoffice's page: the typed addresses are the app's, whose search is another. */}
                    <RecordLink to="/companies" search={{ company: altKey ?? id } as never} whole>
                      <RecordName>{name}</RecordName>
                    </RecordLink>
                    <CompanyRole roleKey={roleKey} />
                  </Stack>
                </Row>
                {isSuspended && <Badge dot>{t('users.record.suspended')}</Badge>}
              </Ends>
            </CardRow>
          ))}
        </CardList>
      )}
    </RecordSection>
  )
}
