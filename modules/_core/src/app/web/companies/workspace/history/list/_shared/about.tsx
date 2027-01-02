import { Avatar } from '@workampo/ui/content'
import { useTranslation } from 'react-i18next'
import type { HistoryEntry } from '#app/use-cases/companies/history/_shared/history.types'
import { targetText } from '../../../../../_shared/history-names'
import { Row } from '../../../../../_shared/layout/_shared/row'
import { Stack } from '../../../../../_shared/layout/_shared/stack'
import { PersonAvatar } from '../../../_shared/person-avatar'

// The name is what a person or a company wrote, in any direction: `bdi` keeps it from turning the text around it.
export function About({ entry: { target } }: { entry: HistoryEntry }) {
  const { t } = useTranslation('history')

  return (
    <Row>
      {target.type === 'member' ? (
        <PersonAvatar person={target} />
      ) : (
        <Avatar kind="company" name={target.name ?? undefined} size="sm" />
      )}
      <Stack>
        <bdi>{targetText(t, target)}</bdi>
      </Stack>
    </Row>
  )
}
