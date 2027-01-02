import { Text } from '@workampo/ui/content'
import { useTranslation } from 'react-i18next'
import type { HistoryEntry } from '#app/use-cases/companies/history/_shared/history.types'
import { personText } from '../../../_shared/history-names'
import { Row } from '../../../_shared/layout/_shared/row'
import { Stack } from '../../../_shared/layout/_shared/stack'
import { PersonAvatar } from './person-avatar'
import { SupportBadge } from './support-badge'

// The name is what a person or a company wrote, in any direction: `bdi` keeps it from turning the text around it.
export function Who({ entry: { actor } }: { entry: HistoryEntry }) {
  const { t } = useTranslation('history')
  if (actor.type === 'support') return <SupportBadge />

  return (
    <Row>
      <PersonAvatar person={actor} />
      <Stack>
        <Text weight="medium">
          <bdi>{personText(t, actor)}</bdi>
        </Text>
      </Stack>
    </Row>
  )
}
