import { CardList, Text } from '@workampo/ui/content'
import { useTranslation } from 'react-i18next'
import type { HistoryRecord } from '#app/use-cases/companies/history/_shared/history.types'
import { actionText, targetText, whereText } from '../../../../_shared/history-names'
import { CardRow } from '../../../../_shared/layout/_shared/card-row'
import { NameLink } from '../../../../_shared/layout/_shared/name-link'
import { RecordSection } from '../../../../_shared/record/record-section/record-section'

// The other entries of the same request; of support's, the ones of the same access.
export function RecordSameRequest({
  title,
  entries,
  onOpen,
  hrefOf,
}: {
  title: string
  entries: HistoryRecord['sameRequest']
  onOpen: (id: string) => void
  hrefOf: (id: string) => string
}) {
  const { t } = useTranslation('history')
  if (entries.length === 0) return null

  return (
    <RecordSection title={title}>
      <CardList>
        {entries.map(({ id, action, target, units }) => (
          <CardRow key={id} linked>
            <NameLink href={hrefOf(id)} onOpen={() => onOpen(id)} weight="medium" wrap whole>
              {actionText(t, action)}
            </NameLink>
            <Text as="div" size="xs" tone="muted">
              <bdi>{targetText(t, target)}</bdi> · <bdi>{whereText(t, units).first}</bdi>
            </Text>
          </CardRow>
        ))}
      </CardList>
    </RecordSection>
  )
}
