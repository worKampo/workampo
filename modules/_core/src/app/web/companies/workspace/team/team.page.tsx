import { getRouteApi, notFound, useNavigate } from '@tanstack/react-router'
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
import { errorKeyOf } from '#app/use-cases/_shared/error-key/error-key'
import { useMembers } from '#app/use-cases/companies/members/list-members/list-members.hook'
import { useCompanyContext } from '#app/use-cases/companies/workspace/read-context/read-context.hook'
import { useDocumentTitle } from '../../../_shared/document-title/document-title'
import { useRouteDrawer } from '../../../_shared/drawer/route-drawer/route-drawer'
import { LoadError } from '../../../_shared/load-error'
import { useListLabels } from '../../../_shared/use-list-labels'
import {
  useCurrentView,
  useSavedViews,
  useSavedViewsConfig,
} from '../_shared/saved-views/saved-views.hook'
import { hasRecord, useTeamListConfig } from './list/_shared/team-list-config'
import { MemberRecord } from './record/record'
import { teamQuery } from './team.search'
import { useSettledValue } from './team.settled-value.hook'

const teamRoute = getRouteApi('/c/$slug/team')

// Empresa › Equipo: the people of the company with their accesses, read-only; whoever administers only some units sees
// the people of those. The search, the filters, the order, the page and the open record are in the address.
export function TeamPage() {
  const { t } = useTranslation('team')
  const { slug } = teamRoute.useParams()
  const address: Record<string, unknown> = teamRoute.useSearch()
  const saved = useSavedViews({ slug, table: 'core.members', address })
  const navigate = useNavigate()
  const labels = useListLabels()
  const record = useRouteDrawer('member')
  const company = useCompanyContext(slug)
  const [figuresOpen, setFiguresOpen] = useFiguresOpen('team')
  const own = useTeamListConfig({
    slug,
    company: company.data?.name ?? '',
    onOpen: record.open,
    hrefOf: record.hrefOf,
  })
  // The config needs what the API counts and the API needs the state, which does not depend on it.
  const state = listStateFromSearch(useSavedViewsConfig(own.config, saved), saved.search)
  const q = useSettledValue(state.q)
  const members = useMembers({ slug, query: teamQuery({ ...state, q }) })
  const config = useSavedViewsConfig(own.withCounts(members.data?.counts), saved)
  function write(next: ListState) {
    const { page, pageSize, ...rest } = listStateToSearch(config, next)
    void navigate({
      to: '/c/$slug/team',
      params: { slug },
      search: {
        ...rest,
        // As numbers: the router quotes a text that reads as one.
        ...(page && { page: Number(page) }),
        ...(pageSize && { pageSize: Number(pageSize) }),
        ...(record.value !== undefined && { member: record.value }),
      },
      replace: true,
      resetScroll: false,
    })
  }
  const change = useCurrentView({ config, address, state, saved, change: write })
  const title = t('page.title')
  useDocumentTitle(title)

  // No longer in the company: the rows on screen go too, as when a company that is not theirs opens.
  if (errorKeyOf(members.error) === 'companies:errors.not_found') throw notFound()

  const loadError = (
    <LoadError
      title={t('page.load_error')}
      detail={t('page.load_error_detail')}
      error={members.error}
      onRetry={() => void members.refetch()}
    />
  )
  if (!members.data && members.isError) return <Page title={title}>{loadError}</Page>

  const items = members.data?.items ?? []

  return (
    <Page
      title={title}
      meta={
        <FiguresSummary
          config={config}
          labels={labels}
          data={members.data}
          open={figuresOpen}
          onOpenChange={setFiguresOpen}
        />
      }
    >
      {members.isRefetchError && loadError}
      <DataList
        config={config}
        state={state}
        onStateChange={change}
        data={members.data}
        busy={members.isPlaceholderData || q !== state.q}
        labels={labels}
        savedViews={saved.actions}
        figuresOpen={figuresOpen}
        onFiguresOpenChange={setFiguresOpen}
        onRowOpen={(row) => {
          if (hasRecord(row)) record.open(row.id)
        }}
        openId={record.value}
      />
      {record.value !== undefined && (
        <MemberRecord
          key={record.value}
          slug={slug}
          userId={record.value}
          row={items.find((row) => row.id === record.value)}
          onLost={record.close}
        />
      )}
    </Page>
  )
}
