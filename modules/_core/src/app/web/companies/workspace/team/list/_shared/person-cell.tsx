import { Text } from '@workampo/ui/content'
import type { MemberRow } from '#app/use-cases/companies/members/list-members/list-members.hook'
import { HighlightedText } from '../../../../../_shared/layout/_shared/highlighted-text'
import { NameLink } from '../../../../../_shared/layout/_shared/name-link'
import { Row } from '../../../../../_shared/layout/_shared/row'
import { Stack } from '../../../../../_shared/layout/_shared/stack'
import { PersonAvatar } from '../../../_shared/person-avatar'

// Who a row is: the avatar opens their card and the name their record. Without a name, the email takes its place.
export function PersonCell({
  row: { userId, name, email },
  query,
  href,
  onOpen,
}: {
  row: MemberRow
  query: string
  href: string
  onOpen: (userId: string) => void
}) {
  return (
    <Row gap="md">
      <PersonAvatar person={{ userId, name: name || email, state: 'member' }} />
      <Stack>
        <NameLink href={href} onOpen={() => onOpen(userId)} weight="medium">
          <bdi>
            <HighlightedText text={name || email} query={query} />
          </bdi>
        </NameLink>
        {name && (
          <Text as="div" size="xs" tone="muted">
            <HighlightedText text={email} query={query} />
          </Text>
        )}
      </Stack>
    </Row>
  )
}
