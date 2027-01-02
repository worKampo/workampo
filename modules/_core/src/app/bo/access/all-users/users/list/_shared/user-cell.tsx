import { Avatar, Text } from '@workampo/ui/content'
import type { UserRow } from '#app/use-cases/access/backoffice/list-all-users/list-all-users.hook'
import { NameLink } from '../../../../../../web/_shared/layout/_shared/name-link'
import { Row } from '../../../../../../web/_shared/layout/_shared/row'
import { Stack } from '../../../../../../web/_shared/layout/_shared/stack'
import { HighlightedText } from '../../../../../../web/_shared/layout/highlight/highlight.text'

// Whose the account of a row is: the name opens its record. Without a name, the email takes its place.
export function UserCell({
  row: { name, email },
  query,
  href,
  onOpen,
}: {
  row: UserRow
  query: string
  href: string
  onOpen: () => void
}) {
  return (
    <Row gap="md">
      <Avatar kind="person" name={name || email} />
      <Stack>
        <NameLink href={href} onOpen={onOpen} weight="medium">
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
