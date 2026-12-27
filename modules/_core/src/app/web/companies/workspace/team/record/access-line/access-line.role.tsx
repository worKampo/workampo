import { useTranslation } from 'react-i18next'
import { INVITATION_ROLES } from '#domain/companies/invitations/invitation-access/invitation-access'
import { RoleBadge } from '../../../../../_shared/roles/role-badge/role-badge'
import { SavedSelect } from '../../../_shared/saved-field/saved-field.select'
import type { Access } from '../access-notes/access-notes'
import type { AccessEditing } from './access-line.types'

// The role of an access, which saves as it is chosen. One this web does not know is only read.
export function AccessRole({
  slug,
  access,
  place,
  change,
}: {
  slug: string
  access: Access
  place: string
  change: AccessEditing['setRole']
}) {
  const { t } = useTranslation(['team', 'companies'])
  if (!INVITATION_ROLES.some((role) => role === access.roleKey))
    return <RoleBadge value={access.roleKey} />

  return (
    <SavedSelect
      slug={slug}
      compact
      label={t('access.role_in', { place })}
      value={access.roleKey}
      options={INVITATION_ROLES.map((role) => ({
        key: role,
        label: t(`companies:shell.roles.${role}`),
      }))}
      change={(roleKey) => change(access, roleKey)}
      labels={{ saved: t('access.saved') }}
    />
  )
}
