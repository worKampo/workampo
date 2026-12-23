import { Avatar, PlatformAvatar, Text } from '@workampo/ui/content'
import { useTranslation } from 'react-i18next'
import type { HistoryEntry } from '#app/use-cases/companies/history/_shared/history.types'
import { Row } from '../../../../../_shared/layout/_shared/row'
import { Stack } from '../../../../../_shared/layout/_shared/stack'
import { actionText, personText, targetText } from './history-names'
import { SupportBadge } from './support-badge'
import { When } from './when'
import { Where } from './where'

// An entry on a phone, read as a sentence: who did what, to whom; under it, when and where.
export function HistoryCard({ entry }: { entry: HistoryEntry }) {
  const { t, i18n } = useTranslation('history')
  const { actor, target } = entry
  const action = actionText(t, entry.action)

  return (
    <Row gap="md" align="start">
      {actor.type === 'support' ? (
        <PlatformAvatar />
      ) : (
        <Avatar kind="person" name={actor.name ?? undefined} />
      )}
      <Stack gap="xs">
        <div>
          {actor.type === 'support' ? (
            <SupportBadge />
          ) : (
            <strong>
              <bdi>{personText(t, actor)}</bdi>
            </strong>
          )}{' '}
          {action.charAt(0).toLocaleLowerCase(i18n.language) + action.slice(1)} ·{' '}
          <bdi>{targetText(t, target)}</bdi>
        </div>
        <Text as="div" size="xs" tone="muted">
          <Row gap="xs" wrap>
            <When entry={entry} /> · <Where entry={entry} plain />
          </Row>
        </Text>
      </Stack>
    </Row>
  )
}
