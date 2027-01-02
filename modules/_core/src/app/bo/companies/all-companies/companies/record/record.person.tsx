import { Avatar, Text } from '@workampo/ui/content'
import type { ReactNode } from 'react'
import { Row } from '../../../../../web/_shared/layout/_shared/row'
import { Stack } from '../../../../../web/_shared/layout/_shared/stack'
import { RecordName } from '../../../../../web/_shared/record/_shared/record-name'

// Someone of the company, with their email; without a name, the email takes its place. `link` draws that first line as
// the way to their account.
export function RecordPerson({
  person: { name, email },
  link = (children) => children,
}: {
  person: { name: string | null; email: string }
  link?: (name: ReactNode) => ReactNode
}) {
  return (
    <Row gap="md">
      <Avatar kind="person" name={name || email} />
      <Stack>
        {link(<RecordName>{name || email}</RecordName>)}
        {name && (
          <Text as="div" size="xs" tone="muted">
            {email}
          </Text>
        )}
      </Stack>
    </Row>
  )
}
