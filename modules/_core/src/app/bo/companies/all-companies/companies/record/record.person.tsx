import { Avatar, Text } from '@workampo/ui/content'
import { Row } from '../../../../../web/_shared/layout/_shared/row'
import { Stack } from '../../../../../web/_shared/layout/_shared/stack'
import { RecordName } from '../../../../../web/_shared/record/_shared/record-name'

// Someone of the company, with their email; without a name, the email takes its place. Not a link: the accounts have no
// page in the backoffice yet.
export function RecordPerson({
  person: { name, email },
}: {
  person: { name: string | null; email: string }
}) {
  return (
    <Row gap="md">
      <Avatar kind="person" name={name || email} />
      <Stack>
        <RecordName>{name || email}</RecordName>
        {name && (
          <Text as="div" size="xs" tone="muted">
            {email}
          </Text>
        )}
      </Stack>
    </Row>
  )
}
