import { Avatar, Text } from '@workampo/ui/content'
import { useTranslation } from 'react-i18next'
import type { MemberRow } from '#app/use-cases/companies/members/list-members/list-members.hook'
import type { UnitRow } from '#app/use-cases/companies/units/units.types'
import { Row } from '../../../../../_shared/layout/_shared/row'
import { Stack } from '../../../../../_shared/layout/_shared/stack'
import { RoleBadge } from '../../../../../_shared/roles/role-badge/role-badge'
import { StateBadge } from '../../_shared/state-badge'
import { AccessPlace } from './access-place'
import { PersonCell } from './person-cell'

// A person on a phone: who they are and, under it, their role, where and how they are in the company.
export function TeamCard({
  row,
  units,
  href,
  onOpen,
}: {
  row: MemberRow
  units: UnitRow[]
  href: string
  onOpen: () => void
}) {
  const { t } = useTranslation('team')
  const { access, accesses } = row

  return (
    <Stack gap="sm">
      <PersonCell row={row} query="" href={href} onOpen={onOpen} />
      <Text as="div" size="xs" tone="muted">
        <Row wrap>
          {access ? (
            <>
              <RoleBadge value={access.roleKey} />
              <Row gap="xs">
                <Avatar kind="company" name={access.unit.name ?? undefined} size="sm" />
                <AccessPlace unit={access.unit} accesses={accesses} units={units} />
              </Row>
            </>
          ) : (
            t('list.no_access')
          )}
          <StateBadge state={row.status} />
          {row.type === 'invitation' && <span>{t('list.not_joined')}</span>}
        </Row>
      </Text>
    </Stack>
  )
}
