import type { ListFilterGroup } from '@workampo/ui/data'
import type { TFunction } from 'i18next'
import type {
  CompaniesPage,
  CompanyRow,
} from '#app/use-cases/companies/backoffice/list-all-companies/list-all-companies.hook'
import { COMPANY_SIZES, COMPANY_STATES } from '#domain/companies/all-companies-list'
import { AsksMoreBadge } from '../../../../../_shared/limits/asks-more-badge'
import { StateBadge } from '../../_shared/state-badge'

// State, when it was created, whether somebody else is in it and whether it asks for a higher limit.
export const companiesFilters = (t: TFunction<'backoffice'>): ListFilterGroup<CompanyRow>[] => [
  {
    id: 'state',
    label: t('companies.list.state'),
    options: COMPANY_STATES.map((state) => ({
      value: state,
      label: t(`companies.states.${state}`),
      badge: <StateBadge state={state} />,
    })),
  },
  {
    id: 'created',
    label: t('companies.list.created'),
    options: [{ value: 'week', label: t('companies.filters.week') }],
  },
  {
    id: 'people',
    label: t('companies.list.people'),
    options: COMPANY_SIZES.map((size) => ({ value: size, label: t(`companies.filters.${size}`) })),
  },
  {
    id: 'asks',
    label: t('asking.filter'),
    options: [{ value: 'more', label: t('asking.badge'), badge: <AsksMoreBadge /> }],
  },
]

// «Eliminándose» is offered only while a company is; one that an address brings keeps its name.
export const withoutRare = (
  filters: ListFilterGroup<CompanyRow>[],
  counts: CompaniesPage['counts'] | undefined,
): ListFilterGroup<CompanyRow>[] =>
  filters.map((group) => {
    if (group.id !== 'state' || counts?.state?.deleting) return group

    return {
      ...group,
      options: group.options.filter(({ value }) => value !== 'deleting'),
      nameOf: (value) => group.options.find((option) => option.value === value)?.label,
    }
  })
