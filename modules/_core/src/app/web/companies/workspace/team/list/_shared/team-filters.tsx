import type { ListFilterGroup } from '@workampo/ui/data'
import type { TFunction } from 'i18next'
import type {
  MemberRow,
  MembersPage,
} from '#app/use-cases/companies/members/list-members/list-members.hook'
import type { UnitRow } from '#app/use-cases/companies/units/units.types'
import { MEMBER_ROLES, MEMBER_STATES, NO_ROLE } from '#domain/companies/members-list'
import { placeOptions } from '../../../_shared/unit-places'
import { isInUnit, roleOf } from '../../_shared/row-match/row-match'
import { StateBadge } from '../../_shared/state-badge'

// The units whose people the reader sees: the ones they manage from the inside, which is what the API lets them see.
const isSeen = (unit: UnitRow) => unit.isActive && unit.manageInside

// Role, state and unit.
export const teamFilters = (
  t: TFunction<['team', 'companies']>,
  units: UnitRow[],
): ListFilterGroup<MemberRow>[] => [
  {
    id: 'role',
    label: t('filters.role'),
    options: MEMBER_ROLES.map((role) => ({
      value: role,
      label: role === NO_ROLE ? t('list.no_access') : t(`companies:shell.roles.${role}`),
    })),
    of: roleOf,
  },
  {
    id: 'state',
    label: t('list.state'),
    options: MEMBER_STATES.map((state) => ({
      value: state,
      label: t(`states.${state}`),
      badge: <StateBadge state={state} />,
    })),
    of: (row) => row.status,
  },
  {
    id: 'unit',
    label: t('filters.unit'),
    all: t('filters.any_unit'),
    search: t('filters.search_unit'),
    options: placeOptions(units.filter(isSeen), t('list.whole_company')),
    nameOf: () => t('filters.other_unit'),
    test: (row, unitId) => isInUnit(row, { units, unitId }),
  },
]

// Offered in its filter only when somebody has it.
const RARE = [
  { id: 'role', value: NO_ROLE },
  { id: 'state', value: 'suspended' },
] as const

// «Sin acceso» and «Desactivado» go while nobody is in them; one that an address brings keeps its name.
export const withoutRare = (
  filters: ListFilterGroup<MemberRow>[],
  counts: MembersPage['counts'] | undefined,
): ListFilterGroup<MemberRow>[] =>
  filters.map((group) => {
    const rare = RARE.find(({ id }) => id === group.id)
    if (!rare || counts?.[rare.id]?.[rare.value]) return group

    return {
      ...group,
      options: group.options.filter(({ value }) => value !== rare.value),
      nameOf: (value) => group.options.find((option) => option.value === value)?.label,
    }
  })
