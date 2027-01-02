import { CardList, Text } from '@workampo/ui/content'
import { useTranslation } from 'react-i18next'
import type { CompanyRecord } from '#app/use-cases/companies/backoffice/company-record/company-record.hook'
import { CardRow } from '../../../../../web/_shared/layout/_shared/card-row'
import { RecordSection } from '../../../../../web/_shared/record/record-section/record-section'
import { UsersLink } from '../_shared/users-link'
import { RecordPerson } from './record.person'

// «Ficha»: whose the company is; the whole line opens their account, over the people of the company.
export function RecordOwner({ company: { id, owner } }: { company: CompanyRecord }) {
  const { t } = useTranslation('backoffice')

  return (
    <RecordSection title={t('companies.list.owner')}>
      {owner ? (
        <CardList>
          <CardRow linked>
            <RecordPerson
              person={owner}
              link={(name) => (
                <UsersLink companyId={id} userId={owner.id} whole>
                  {name}
                </UsersLink>
              )}
            />
          </CardRow>
        </CardList>
      ) : (
        <Text tone="muted">{t('companies.no_owner')}</Text>
      )}
    </RecordSection>
  )
}
