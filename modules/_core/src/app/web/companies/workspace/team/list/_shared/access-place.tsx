import { useTranslation } from 'react-i18next'
import type { MemberRow } from '#app/use-cases/companies/members/list-members/list-members.hook'
import type { UnitRow } from '#app/use-cases/companies/units/units.types'
import { Hint } from '../../../../../_shared/layout/_shared/hint'
import { unitPath } from '../../_shared/unit-path/unit-path'

// «Sede Norte › Almacén Norte +1»: the unit of the strongest access and how many more there are.
export function AccessPlace({
  unit,
  accesses,
  units,
}: {
  unit: NonNullable<MemberRow['access']>['unit']
  accesses: number
  units: UnitRow[]
}) {
  const { t } = useTranslation('team')
  const more = accesses - 1

  return (
    <span>
      <bdi>{unit.isRoot ? t('list.whole_company') : unitPath(units, unit)}</bdi>
      {more > 0 && (
        <>
          {' '}
          <Hint content={t('list.more_accesses', { count: more })}>+{more}</Hint>
        </>
      )}
    </span>
  )
}
