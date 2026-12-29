import { Avatar, Text } from '@workampo/ui/content'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { CardRow } from '../../../../../_shared/layout/_shared/card-row'
import { Ends } from '../../../../../_shared/layout/_shared/ends'
import { Row } from '../../../../../_shared/layout/_shared/row'
import { Stack } from '../../../../../_shared/layout/_shared/stack'
import { PlaceName } from '../../../../../_shared/record/_shared/place-name'
import { RoleBadge } from '../../../../../_shared/roles/role-badge/role-badge'
import { RoleInfo } from '../../../_shared/role-info/role-info'
import type { Access } from '../access-notes/access-notes'
import { AccessRemove } from './access-line.remove'
import { AccessRole } from './access-line.role'
import type { AccessEditing } from './access-line.types'

// A line of a list of accesses: where, what it adds to the others and the role, a badge or, for whoever may change it, its
// select with the ✕ at the end; beside it, what that role can do. On a phone the role goes under the note and the ✕ stays at the right.
export function AccessLine({
  slug,
  access,
  above,
  note,
  editing,
}: {
  slug: string
  access: Access
  // The units over it, from the top down, without the company.
  above: string[]
  note?: ReactNode
  editing?: AccessEditing | undefined
}) {
  const { t } = useTranslation('team')
  const { unit, roleKey } = access
  const place = unit.isRoot ? t('record.the_company') : [...above, unit.name ?? ''].join(' › ')

  return (
    <CardRow>
      <Avatar kind="company" name={unit.name ?? undefined} />
      <Ends>
        <Stack gap="xs">
          <PlaceName
            above={above}
            name={unit.isRoot ? t('list.whole_company') : (unit.name ?? '')}
          />
          {note && (
            <Text size="xs" tone="muted">
              {note}
            </Text>
          )}
        </Stack>
        <Row gap="xs" fixed>
          {editing ? (
            <AccessRole slug={slug} access={access} place={place} change={editing.setRole} />
          ) : (
            <RoleBadge value={roleKey} />
          )}
          <RoleInfo slug={slug} roleKey={roleKey} />
        </Row>
      </Ends>
      {editing && <AccessRemove slug={slug} access={access} place={place} editing={editing} />}
    </CardRow>
  )
}
