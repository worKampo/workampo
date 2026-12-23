import { Trans, useTranslation } from 'react-i18next'
import type { HistoryEntry } from '#app/use-cases/companies/history/_shared/history.types'
import { Row } from '../../../../_shared/layout/_shared/row'
import { RecordButton } from '../../../../_shared/record/_shared/record-button'
import { personText, unitText } from '../../_shared/history-names'

// The foot of a record: the history of the person it is about, and of the first unit it touches. A deleted account has
// nobody behind to look for, and the whole company is the list itself.
export function RecordMore({ slug, entry }: { slug: string; entry: HistoryEntry }) {
  const { t } = useTranslation('history')
  const { target } = entry
  const person = target.type === 'member' && target.state !== 'deleted' ? target : undefined
  const unit = entry.units.find(({ isRoot }) => !isRoot)
  if (!person && !unit) return null

  return (
    <Row wrap>
      {person && (
        <RecordButton to="/c/$slug/history" params={{ slug }} search={{ about: person.userId }}>
          <Trans
            t={t}
            i18nKey="record.more_about"
            values={{ person: personText(t, person) }}
            components={{ name: <bdi /> }}
          />
        </RecordButton>
      )}
      {unit && (
        <RecordButton to="/c/$slug/history" params={{ slug }} search={{ unit: unit.id }}>
          <Trans
            t={t}
            i18nKey="record.more_in"
            values={{ unit: unitText(t, unit) }}
            components={{ name: <bdi /> }}
          />
        </RecordButton>
      )}
    </Row>
  )
}
