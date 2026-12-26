import { Avatar, Text } from '@workampo/ui/content'
import { useTranslation } from 'react-i18next'
import type { MemberRow } from '#app/use-cases/companies/members/list-members/list-members.hook'
import type { UnitRow } from '#app/use-cases/companies/units/units.types'
import { Row } from '../../../../../_shared/layout/_shared/row'
import { Stack } from '../../../../../_shared/layout/_shared/stack'
import { RoleIcons } from '../../../../../_shared/roles/role-badge/role-badge.role-icons'
import { AccessPlace } from './access-place'

// The strongest access of a person, in two lines: where, with how many more they have, and the role.
export function AccessCell({
  row: { access, accesses },
  units,
}: {
  row: MemberRow
  units: UnitRow[]
}) {
  const { t } = useTranslation(['team', 'companies'])
  if (!access) return <Text tone="muted">{t('list.no_access')}</Text>
  const { roleKey, unit } = access

  return (
    <Row>
      <Avatar kind="company" name={unit.name ?? undefined} size="md" />
      <Stack>
        <AccessPlace unit={unit} accesses={accesses} units={units} />
        <Text as="div" size="xs" tone="muted">
          <Row gap="xs">
            {RoleIcons[roleKey]}
            {t(`companies:shell.roles.${roleKey}`, { defaultValue: roleKey })}
          </Row>
        </Text>
      </Stack>
    </Row>
  )
}
