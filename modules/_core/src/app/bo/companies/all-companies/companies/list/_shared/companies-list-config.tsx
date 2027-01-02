import type { ListConfig, ListView } from '@workampo/ui/data'
import { useCallback, useEffect, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import type {
  CompaniesPage,
  CompanyRow,
} from '#app/use-cases/companies/backoffice/list-all-companies/list-all-companies.hook'
import { allCompaniesList } from '#domain/companies/all-companies-list'
import { HighlightedText } from '../../../../../../web/_shared/layout/highlight/highlight.text'
import { AsksMoreBadge } from '../../../../../_shared/limits/asks-more-badge'
import { StateBadge } from '../../_shared/state-badge'
import { COMPANY_VIEWS } from '../../companies.search'
import { companiesFilters, withoutRare } from './companies-filters'
import { CompanyCard } from './company-card'
import { CompanyCell } from './company-cell'
import { CompanyState } from './company-state'
import { CreatedCell } from './created-cell'
import { OwnerCell } from './owner-cell'

type Counts = CompaniesPage['counts'] | undefined

// The table of every company. `withCounts` is the same one with what the API counts of all of them: the figures, and
// «Eliminándose» among the filters only when there is one.
export function useCompaniesListConfig({
  onOpen,
  hrefOf,
}: {
  // A new function on each draw, so it is read when a name is pressed.
  onOpen: (row: CompanyRow) => void
  // The address of the record of a company, by its code.
  hrefOf: (code: string) => string
}) {
  const { t } = useTranslation('backoffice')
  const latest = useRef(onOpen)
  useEffect(() => {
    latest.current = onOpen
  })

  const config = useMemo((): ListConfig<CompanyRow> => {
    const link = (row: CompanyRow) => ({
      href: hrefOf(row.altKey ?? row.id),
      onOpen: () => latest.current(row),
    })

    return {
      spec: allCompaniesList,
      noun: {
        one: t('companies.list.noun_singular'),
        many: t('companies.list.noun_plural'),
        none: t('companies.list.noun_none'),
        all: t('companies.list.all'),
      },
      rowId: (row) => row.id,
      rowName: (row) => row.name,
      columns: [
        {
          id: 'name',
          label: t('companies.list.company'),
          width: 320,
          locked: true,
          sort: 'text',
          cell: (row, query) => (
            <CompanyCell row={row} query={query} {...link(row)}>
              <HighlightedText text={`/c/${row.slug}`} query={query} />
            </CompanyCell>
          ),
        },
        {
          id: 'owner',
          label: t('companies.list.owner'),
          width: 260,
          sort: 'text',
          cell: (row, query) => <OwnerCell row={row} query={query} />,
        },
        {
          id: 'state',
          label: t('companies.list.state'),
          width: 150,
          sort: 'state',
          cell: (row) => <CompanyState row={row} />,
        },
        {
          id: 'people',
          label: t('companies.list.people'),
          width: 120,
          hidden: true,
          sort: 'number',
          cell: (row) => row.people,
        },
        {
          id: 'created',
          label: t('companies.list.created'),
          width: 170,
          sort: 'date',
          cell: (row) => <CreatedCell at={row.createdAt} />,
        },
      ],
      select: { bulk: [], print: { title: t('companies.title') } },
      card: (row) => <CompanyCard row={row} {...link(row)} />,
      search: {
        label: t('companies.list.search'),
        placeholder: t('companies.list.search_placeholder'),
      },
      filters: companiesFilters(t),
      views: [
        {
          id: 'asking',
          label: t('asking.companies'),
          fig: t('asking.figure'),
          status: <AsksMoreBadge />,
          set: COMPANY_VIEWS.asking,
        },
        {
          id: 'new',
          label: t('companies.list.new'),
          fig: t('companies.list.new_figure'),
          set: COMPANY_VIEWS.new,
        },
        {
          id: 'active',
          label: t('companies.list.active'),
          fig: t('companies.list.active_figure'),
          status: <StateBadge state="active" />,
          set: COMPANY_VIEWS.active,
        },
        {
          id: 'all',
          label: t('companies.list.all'),
          fig: t('companies.list.all_figure'),
          set: COMPANY_VIEWS.all,
        },
      ],
      startView: 'all',
      // No view of one's own here, nor anything to export.
      menu: ['columns', 'sort', 'reset'],
      export: 'off',
      emptyText: t('companies.list.empty_text'),
    }
  }, [t, hrefOf])

  const withCounts = useCallback(
    (counts: Counts): ListConfig<CompanyRow> => ({
      ...config,
      filters: withoutRare(config.filters ?? [], counts),
      views: (config.views ?? []).map((view) => withValue(view, counts)),
    }),
    [config],
  )

  return { config, withCounts }
}

// A figure counts every company, whatever the search and the filters.
function withValue(view: ListView, counts: Counts): ListView {
  if (!counts) return view
  const { active = 0, deleting = 0 } = counts.state ?? {}
  const values: Record<string, number> = {
    asking: counts.asks?.more ?? 0,
    new: counts.created?.week ?? 0,
    active,
    all: active + deleting,
  }

  return { ...view, value: values[view.id] ?? 0 }
}
