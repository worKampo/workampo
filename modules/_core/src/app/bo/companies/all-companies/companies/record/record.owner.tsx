import { CardList, Text } from '@workampo/ui/content'
import { useTranslation } from 'react-i18next'
import type { CompanyRecord } from '#app/use-cases/companies/backoffice/company-record/company-record.hook'
import { CardRow } from '../../../../../web/_shared/layout/_shared/card-row'
import { RecordSection } from '../../../../../web/_shared/record/record-section/record-section'
import { RecordPerson } from './record.person'

// «Resumen»: whose the company is.
export function RecordOwner({ owner }: { owner: CompanyRecord['owner'] }) {
  const { t } = useTranslation('backoffice')

  return (
    <RecordSection title={t('companies.list.owner')}>
      {owner ? (
        <CardList>
          <CardRow>
            <RecordPerson person={owner} />
          </CardRow>
        </CardList>
      ) : (
        <Text tone="muted">{t('companies.no_owner')}</Text>
      )}
    </RecordSection>
  )
}
