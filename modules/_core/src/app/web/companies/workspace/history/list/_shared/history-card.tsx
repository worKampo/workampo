import { PlatformAvatar, Text } from '@workampo/ui/content'
import { useTranslation } from 'react-i18next'
import type { HistoryEntry } from '#app/use-cases/companies/history/_shared/history.types'
import { NameLink } from '../../../../../_shared/layout/_shared/name-link'
import { Row } from '../../../../../_shared/layout/_shared/row'
import { Stack } from '../../../../../_shared/layout/_shared/stack'
import { actionText, personText, targetText } from '../../../_shared/history-names'
import { PersonAvatar } from '../../../_shared/person-avatar'
import { SupportBadge } from '../../../_shared/support-badge'
import { When } from '../../../_shared/when'
import { Where } from './where'

// An entry on a phone, read as a sentence: who did what, to whom; under it, when and where.
export function HistoryCard({
  entry,
  href,
  onOpen,
}: {
  entry: HistoryEntry
  href: string
  onOpen: (id: string) => void
}) {
  const { t, i18n } = useTranslation('history')
  const { actor, target } = entry
  const action = actionText(t, entry.action)

  return (
    <Row gap="md" align="start">
      {actor.type === 'support' ? <PlatformAvatar /> : <PersonAvatar person={actor} />}
      <Stack gap="xs">
        <Text as="div">
          {actor.type === 'support' ? (
            <SupportBadge />
          ) : (
            <strong>
              <bdi>{personText(t, actor)}</bdi>
            </strong>
          )}{' '}
          <NameLink href={href} onOpen={() => onOpen(entry.id)} weight="normal">
            {action.charAt(0).toLocaleLowerCase(i18n.language) + action.slice(1)}
          </NameLink>{' '}
          · <bdi>{targetText(t, target)}</bdi>
        </Text>
        <Text as="div" size="xs" tone="muted">
          <Row gap="xs" wrap>
            <When entry={entry} /> · <Where entry={entry} plain />
          </Row>
        </Text>
      </Stack>
    </Row>
  )
}
