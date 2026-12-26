import { Text } from '@workampo/ui/content'
import type { MemberRow } from '#app/use-cases/companies/members/list-members/list-members.hook'
import { HighlightedText } from '../../../../../_shared/layout/_shared/highlighted-text'
import { NameLink } from '../../../../../_shared/layout/_shared/name-link'
import { Row } from '../../../../../_shared/layout/_shared/row'
import { Stack } from '../../../../../_shared/layout/_shared/stack'
import { PersonAvatar } from '../../../_shared/person-avatar'

// Who a row is: the avatar opens their card and the name their record. Without a name, the email takes its place.
export function PersonCell({
  row: { id, type, name, email },
  query,
  href,
  onOpen,
}: {
  row: MemberRow
  query: string
  // None for an invitation: its record comes with the screens of ticket #411.
  href: string | undefined
  onOpen: (id: string) => void
}) {
  return (
    <Row gap="md">
      <PersonAvatar
        person={{
          userId: id,
          name: name || email,
          state: type === 'invitation' ? 'invited' : 'member',
        }}
      />
      <Stack>
        <NameLink {...(href !== undefined && { href })} onOpen={() => onOpen(id)} weight="medium">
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
