import { Trans, useTranslation } from 'react-i18next'
import type { PlacedUnit } from '../../_shared/unit-path/unit-path'
import { unitPath } from '../../_shared/unit-path/unit-path'
import type { Access } from '../access-notes/access-notes'
import type { Standing } from './give-access.standing'

const NAME = { name: <bdi /> }

// Under «Dónde»: what the access reaches or, when there is one that has to do with it, what saving would do.
export function StandingText({
  standing,
  access,
  units,
}: {
  standing: Standing
  access: Access
  units: readonly PlacedUnit[]
}) {
  const { t } = useTranslation(['team', 'companies'])
  const roleName = (roleKey: string) =>
    t(`companies:shell.roles.${roleKey}`, { defaultValue: roleKey })
  const placeOf = ({ unit }: Access) =>
    unit.isRoot ? t('record.the_company') : unitPath(units, unit)

  if (standing.kind === 'changes')
    return (
      <Trans
        t={t}
        i18nKey="access.will_change"
        values={{
          role: roleName(standing.from.roleKey),
          unit: placeOf(standing.from),
          next: roleName(access.roleKey),
        }}
        components={NAME}
      />
    )
  if (standing.kind === 'covered')
    return (
      <Trans
        t={t}
        i18nKey="access.will_be_covered"
        values={{ role: roleName(standing.by.roleKey), unit: placeOf(standing.by) }}
        components={NAME}
      />
    )
  if (access.unit.isRoot) return t('record.in_company')

  return (
    <Trans
      t={t}
      i18nKey="access.where_unit"
      values={{ unit: access.unit.name ?? '' }}
      components={NAME}
    />
  )
}
