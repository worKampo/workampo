import { getRouteApi, notFound, useNavigate } from '@tanstack/react-router'
import { DataList, type ListState, listStateFromSearch, listStateToSearch } from '@workampo/ui/data'
import { Page } from '@workampo/ui/layout'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { errorKeyOf } from '#app/use-cases/_shared/error-key/error-key'
import { isForbidden } from '#app/use-cases/companies/_shared/forbidden'
import { useHistory } from '#app/use-cases/companies/history/list-history/list-history.hook'
import { useHistoryPeople } from '#app/use-cases/companies/history/list-people/list-people.hook'
import { useDocumentTitle } from '../../../_shared/document-title/document-title'
import { useRouteDrawer } from '../../../_shared/drawer/route-drawer/route-drawer'
import { LoadError } from '../../../_shared/load-error'
import { useToast } from '../../../_shared/toast/toast'
import { useListLabels } from '../../../_shared/use-list-labels'
import {
  useCurrentView,
  useSavedViews,
  useSavedViewsConfig,
} from '../_shared/saved-views/saved-views.hook'
import { historySearch, useHistoryRequest } from './history.search'
import { useHistoryFilters } from './list/_shared/history-filters'
import { useHistoryListConfig } from './list/_shared/history-list-config'
import { HistoryRecord } from './record/record'

const isNotMember = (error: unknown) => errorKeyOf(error) === 'companies:errors.not_found'

const historyRoute = getRouteApi('/c/$slug/history')

// Empresa › Historial: every change of the company, of every module, the newest first. Nobody edits or deletes an entry.
// The filters, the period, the order, the size and the columns are in the address.
export function HistoryPage() {
  const { t } = useTranslation('history')
  const { slug } = historyRoute.useParams()
  const address: Record<string, unknown> = historyRoute.useSearch()
  const saved = useSavedViews({ slug, table: 'core.history', address })
  const navigate = useNavigate()
  const toast = useToast()
  const labels = useListLabels()
  const record = useRouteDrawer('entry')
  const { request, period, filtered } = useHistoryRequest(saved)
  const history = useHistory({ slug, request })
  const people = useHistoryPeople(slug)
  const items = useMemo(
    () => history.data?.pages.flatMap((page) => page.items) ?? [],
    [history.data],
  )
  const own = useHistoryListConfig({
    period,
    filtered,
    filters: useHistoryFilters({ slug, items, people: people.data?.items }),
    onWiden: (wider) => change({ ...state, f: { ...state.f, period: [wider] } }),
    onOpen: record.open,
    hrefOf: record.hrefOf,
  })
  const config = useSavedViewsConfig(own, saved)
  const state = listStateFromSearch(config, historySearch(saved.search))
  // What the rest of the address held is written again from the state, so a link's short params go.
  function write(next: ListState) {
    const { pageSize, ...rest } = listStateToSearch(config, next)
    const days = Number(rest['f.period'])
    void navigate({
      to: '/c/$slug/history',
      params: { slug },
      search: {
        ...rest,
        // As numbers: the router quotes a text that reads as one.
        ...(pageSize && { pageSize: Number(pageSize) }),
        ...(days && { 'f.period': days }),
        ...(record.value !== undefined && { entry: record.value }),
      },
      replace: true,
      resetScroll: false,
    })
  }
  const change = useCurrentView({ config, address, state, saved, change: write })
  const title = t('page.title')
  useDocumentTitle(title)

  // No longer in the company: the rows on screen go too, as when a company that is not theirs opens.
  if (isNotMember(history.error) || isNotMember(people.error)) throw notFound()

  const loadError = (
    <LoadError
      title={t('page.load_error')}
      detail={t('page.load_error_detail')}
      error={history.error}
      onRetry={() => void history.refetch()}
    />
  )
  if (!history.data && history.isError) return <Page title={title}>{loadError}</Page>

  // The rows on screen are still the ones of the order, size or period before: what is left is not known yet.
  const changing = history.isPlaceholderData
  const waiting = !history.data || (changing && items.length === 0)
  const loadMore = async () => {
    const { isFetchNextPageError, error } = await history.fetchNextPage()
    // Without access another page takes this one's place, and trying again would not help.
    if (isForbidden(error) || isNotMember(error)) return
    if (isFetchNextPageError) toast({ tone: 'error', text: t('page.load_more_error') })
  }

  return (
    <Page title={title}>
      {history.isRefetchError && loadError}
      <DataList
        config={config}
        state={state}
        onStateChange={change}
        // Still loading, or nothing was found before: «no results» would answer for what is not known yet.
        data={waiting ? undefined : { items, total: items.length, counts: {} }}
        busy={changing || waiting}
        onRowOpen={(entry) => record.open(entry.id)}
        openId={record.value}
        labels={labels}
        savedViews={saved.actions}
        loadMore={{
          hasMore: changing || history.hasNextPage,
          loading: changing || history.isFetchingNextPage,
          onLoad: () => void loadMore(),
        }}
      />
      {record.value !== undefined && (
        <HistoryRecord
          slug={slug}
          id={record.value}
          items={items}
          onMove={record.move}
          hrefOf={record.hrefOf}
        />
      )}
    </Page>
  )
}
