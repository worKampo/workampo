import type { MatrixCell, MatrixGroup, MatrixLabels } from '@workampo/ui/data'
import { useTranslation } from 'react-i18next'
import type { RoleAction } from '#app/use-cases/companies/roles/list-roles/list-roles.hook'
import { ROLES_BY_STRENGTH } from '#domain/companies/roles/strongest-role/strongest-role'
import { type RoleRow, roleAreas } from './role-matrix.areas'

// What each role can do, in words and by areas: the same for Empresa › Roles and for the dialog of one role.
export function useRoleMatrix(actions: readonly RoleAction[]): {
  labels: MatrixLabels
  groups: MatrixGroup[]
} {
  const { t } = useTranslation('roles')
  const cellOf = (reach: RoleRow['reach'][keyof RoleRow['reach']]): MatrixCell => {
    if (reach === 'full') return 'yes'
    if (reach === 'none') return 'no'

    return { text: t(`reach.${reach}`) }
  }

  return {
    labels: {
      rows: t('matrix.rows'),
      columns: t('matrix.role'),
      yes: t('matrix.yes'),
      no: t('matrix.no'),
    },
    groups: roleAreas(actions).map((area) => ({
      id: area.id,
      name: t(`areas.${area.id}`, { defaultValue: area.id }),
      rows: area.rows.map((row) => ({
        id: row.id,
        label: t(row.text, { defaultValue: row.id }),
        note: row.note && t(row.note, { defaultValue: '' }),
        cells: Object.fromEntries(ROLES_BY_STRENGTH.map((id) => [id, cellOf(row.reach[id])])),
      })),
    })),
  }
}
