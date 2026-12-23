import { Avatar } from '@workampo/ui/content'
import { useTranslation } from 'react-i18next'
import type { HistoryEntry } from '#app/use-cases/companies/history/_shared/history.types'
import { Row } from '../../../../../_shared/layout/_shared/row'
import { Stack } from '../../../../../_shared/layout/_shared/stack'
import { targetText } from './history-names'

// The name is what a person or a company wrote, in any direction: `bdi` keeps it from turning the text around it.
export function About({ entry: { target } }: { entry: HistoryEntry }) {
  const { t } = useTranslation('history')

  return (
    <Row>
      <Avatar
        kind={target.type === 'member' ? 'person' : 'company'}
        name={target.name ?? undefined}
        size={target.type === 'member' ? 'md' : 'sm'}
      />
      <Stack>
        <bdi>{targetText(t, target)}</bdi>
      </Stack>
    </Row>
  )
}
