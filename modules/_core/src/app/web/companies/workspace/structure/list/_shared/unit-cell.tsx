import { Avatar, Text } from '@workampo/ui/content'
import { useTranslation } from 'react-i18next'
import type { UnitRow } from '#app/use-cases/companies/units/units.types'
import { Badge } from '../../../../../_shared/layout/_shared/badge'
import { HighlightedText } from '../../../../../_shared/layout/_shared/highlighted-text'
import { NameLink } from '../../../../../_shared/layout/_shared/name-link'
import { Row } from '../../../../../_shared/layout/_shared/row'
import { Stack } from '../../../../../_shared/layout/_shared/stack'
import { useKindName } from '../../../_shared/use-kind-name'
import { kindIcon } from '../../_shared/kind-icon'
import { unitStatus } from '../unit-status/unit-status'

// A unit's row: its avatar, its name (the link that opens the record) with its badges, and a line with who reaches it.
// The company's own row is not a record: it is a line of the tree, with no link.
export function UnitCell({
  row,
  inside,
  query,
  onOpen,
}: {
  row: UnitRow
  inside: number
  query: string
  onOpen: (id: string) => void
}) {
  const { t } = useTranslation('structure')
  const nameOf = useKindName()
  const people = row.people
  const peopleText = (count: number) =>
    count === 0 ? t('list.people_nobody') : t('list.people', { count })
  const status = unitStatus(row)
  const parts =
    !row.isRoot && !row.isActive
      ? [t('list.off_meta')]
      : [
          row.isRoot &&
            (people === undefined
              ? t('list.company_meta')
              : t('list.company_people', { count: people })),
          !row.isRoot && people !== undefined && peopleText(people),
          !row.isRoot && inside > 0 && t('list.inside', { count: inside }),
        ].filter(Boolean)

  return (
    <Row gap="md" align="start">
      <Avatar kind="company" name={row.name} size="md" />
      <Stack>
        <Row wrap>
          {row.isRoot ? (
            <>
              <NameLink>{row.name}</NameLink>
              <Badge>{t('list.company_badge')}</Badge>
            </>
          ) : (
            <NameLink href={`?unit=${row.id}`} onOpen={() => onOpen(row.id)} muted={!row.isActive}>
              <HighlightedText text={row.name} query={query} />
            </NameLink>
          )}
          {!row.isRoot && <Badge icon={kindIcon(row.kind)}>{nameOf(row.kind)}</Badge>}
          {status === 'off' && <Badge>{t('list.state_off')}</Badge>}
          {status === 'noAdmin' && <Badge tone="warn">{t('list.no_admin')}</Badge>}
        </Row>
        <Text size="xs" tone="muted">
          {parts.join(' · ')}
        </Text>
      </Stack>
    </Row>
  )
}
