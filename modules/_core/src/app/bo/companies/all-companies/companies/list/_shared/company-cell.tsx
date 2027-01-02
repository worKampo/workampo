import { Avatar, Text } from '@workampo/ui/content'
import type { ReactNode } from 'react'
import type { CompanyRow } from '#app/use-cases/companies/backoffice/list-all-companies/list-all-companies.hook'
import { NameLink } from '../../../../../../web/_shared/layout/_shared/name-link'
import { Row } from '../../../../../../web/_shared/layout/_shared/row'
import { Stack } from '../../../../../../web/_shared/layout/_shared/stack'
import { HighlightedText } from '../../../../../../web/_shared/layout/highlight/highlight.text'

// Which company a row is: its name opens its record. `children` is what goes under the name.
export function CompanyCell({
  row: { name },
  query,
  href,
  onOpen,
  children,
}: {
  row: CompanyRow
  query: string
  href: string
  onOpen: () => void
  children: ReactNode
}) {
  return (
    <Row gap="md">
      <Avatar kind="company" name={name} />
      <Stack>
        <NameLink href={href} onOpen={onOpen} weight="medium">
          <bdi>
            <HighlightedText text={name} query={query} />
          </bdi>
        </NameLink>
        <Text as="div" size="xs" tone="muted">
          {children}
        </Text>
      </Stack>
    </Row>
  )
}
