import { CardList } from '@workampo/ui/content'
import { useTranslation } from 'react-i18next'
import type { HistoryEntry } from '#app/use-cases/companies/history/_shared/history.types'
import { personText } from '../../../../_shared/history-names'
import { Badge } from '../../../../_shared/layout/_shared/badge'
import { CardRow } from '../../../../_shared/layout/_shared/card-row'
import { Row } from '../../../../_shared/layout/_shared/row'
import { RecordName } from '../../../../_shared/record/_shared/record-name'
import { RecordSection } from '../../../../_shared/record/record-section/record-section'
import { PersonAvatar } from '../../_shared/person-avatar'

export function RecordConsequences({
  consequences,
}: {
  consequences: HistoryEntry['consequences']
}) {
  const { t } = useTranslation(['history', 'companies'])
  if (consequences.length === 0) return null

  return (
    <RecordSection title={t('record.consequences')}>
      <CardList>
        {consequences.map(({ person, effect, roleKey }, index) => {
          const gains = effect === 'gains'

          return (
            // Someone may lose the same role in two units. An entry never changes, nor its order.
            <CardRow key={`${person.userId} ${index}`}>
              <Row>
                <PersonAvatar person={person} />
                <RecordName>{personText(t, person)}</RecordName>
              </Row>
              <Badge
                tone={gains ? 'positive' : 'negative'}
                spoken={t(gains ? 'record.gains' : 'record.loses')}
              >
                {gains ? '+' : '−'}{' '}
                {t(`companies:shell.roles.${roleKey}`, { defaultValue: roleKey })}
              </Badge>
            </CardRow>
          )
        })}
      </CardList>
    </RecordSection>
  )
}
