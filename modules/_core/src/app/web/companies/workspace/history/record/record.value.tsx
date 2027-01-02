import { Avatar, Text } from '@workampo/ui/content'
import { useTranslation } from 'react-i18next'
import type { HistoryEntry } from '#app/use-cases/companies/history/_shared/history.types'
import { personText, unitText } from '../../../../_shared/history-names'
import { Badge } from '../../../../_shared/layout/_shared/badge'
import { Row } from '../../../../_shared/layout/_shared/row'
import { RoleBadge } from '../../../../_shared/roles/role-badge/role-badge'

type Change = HistoryEntry['changes'][number]

const STATUSES = { active: 'positive', inactive: 'plain', suspended: 'plain' } as const

// A value as its own screen draws it: a role and a status as badges, a unit and a person with their avatar.
// `ofPerson`: a status says so of a person, not of a unit («Activo»).
export function RecordValue({
  type,
  value,
  ofPerson = false,
}: {
  type: Change['type']
  value: Change['after']
  ofPerson?: boolean
}) {
  const { t } = useTranslation('history')
  if (value === null) return <Text tone="muted">—</Text>
  if (typeof value !== 'string') {
    const isPerson = 'userId' in value

    return (
      <Row>
        <Avatar kind={isPerson ? 'person' : 'company'} name={value.name ?? undefined} size="sm" />
        <bdi>{isPerson ? personText(t, value) : unitText(t, value)}</bdi>
      </Row>
    )
  }
  if (type === 'role') return <RoleBadge value={value} />
  if (type === 'status' && value in STATUSES) {
    const status = value as keyof typeof STATUSES

    return (
      <Badge tone={STATUSES[status]} dot={status === 'active'}>
        {ofPerson && status !== 'inactive' ? t(`person.${status}`) : t(`record.statuses.${status}`)}
      </Badge>
    )
  }

  return <bdi>{value}</bdi>
}
