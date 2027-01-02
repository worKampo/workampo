import { useNavigate, useSearch } from '@tanstack/react-router'
import {
  DataList,
  FiguresSummary,
  type ListState,
  listStateFromSearch,
  listStateToSearch,
  useFiguresOpen,
} from '@workampo/ui/data'
import { Page } from '@workampo/ui/layout'
import { useTranslation } from 'react-i18next'
import {
  type CompanyRow,
  useAllCompanies,
} from '#app/use-cases/companies/backoffice/list-all-companies/list-all-companies.hook'
import { useDocumentTitle } from '../../../../web/_shared/document-title/document-title'
import { useRouteDrawer } from '../../../../web/_shared/drawer/route-drawer/route-drawer'
import { LoadError } from '../../../../web/_shared/load-error'
import { useSettledValue } from '../../../../web/_shared/settled-value.hook'
import { useListLabels } from '../../../../web/_shared/use-list-labels'
import { companiesQuery } from './companies.search'
import { useCompaniesListConfig } from './list/_shared/companies-list-config'
import { CompanyRecord } from './record/record'

// Clientes › Empresas: every company, for worKampo's team, only to look at. The search, the filters, the order, the page
// and the company that is open are in the address.
export function CompaniesPage() {
  const { t } = useTranslation('backoffice')
  const address: Record<string, unknown> = useSearch({ strict: false })
  const navigate = useNavigate()
  const labels = useListLabels()
  const record = useRouteDrawer('company')
  const [figuresOpen, setFiguresOpen] = useFiguresOpen('companies')
  const onOpen = (row: CompanyRow) => record.open(row.altKey ?? row.id)
  const own = useCompaniesListConfig({ onOpen, hrefOf: record.hrefOf })
  const state = listStateFromSearch(own.config, address)
  const q = useSettledValue(state.q)
  const companies = useAllCompanies(companiesQuery({ ...state, q }))
  const config = own.withCounts(companies.data?.counts)
  const title = t('companies.title')
  useDocumentTitle(title)

  function change(next: ListState) {
    const { page, pageSize, ...rest } = listStateToSearch(config, next)
    void navigate({
      to: '/companies',
      search: {
        ...rest,
        // As numbers: the router quotes a text that reads as one.
        ...(page && { page: Number(page) }),
        ...(pageSize && { pageSize: Number(pageSize) }),
        ...(record.value !== undefined && { company: record.value }),
      },
      replace: true,
      resetScroll: false,
    })
  }

  const loadError = (
    <LoadError
      title={t('companies.load_error')}
      detail={t('companies.load_error_detail')}
      error={companies.error}
      onRetry={() => void companies.refetch()}
    />
  )
  const open = companies.data?.items.find(({ id, altKey }) =>
    [id, altKey].includes(record.value ?? ''),
  )
  const drawer = record.value !== undefined && (
    <CompanyRecord key={record.value} id={record.value} row={open} />
  )
  // The record is another request: a company opened by its address shows also when the list fails.
  if (!companies.data && companies.isError)
    return (
      <Page title={title}>
        {loadError}
        {drawer}
      </Page>
    )

  return (
    <Page
      title={title}
      meta={
        <FiguresSummary
          config={config}
          labels={labels}
          data={companies.data}
          open={figuresOpen}
          onOpenChange={setFiguresOpen}
        />
      }
    >
      {companies.isRefetchError && loadError}
      <DataList
        config={config}
        state={state}
        onStateChange={change}
        data={companies.data}
        busy={companies.isPlaceholderData || q !== state.q}
        labels={labels}
        figuresOpen={figuresOpen}
        onFiguresOpenChange={setFiguresOpen}
        onRowOpen={onOpen}
        openId={open?.id}
      />
      {drawer}
    </Page>
  )
}
