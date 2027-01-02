import { getRouteApi, notFound, useNavigate } from '@tanstack/react-router'
import { Button } from '@workampo/ui/actions'
import {
  DataList,
  FiguresSummary,
  type ListState,
  listStateFromSearch,
  listStateToSearch,
  useFiguresOpen,
} from '@workampo/ui/data'
import { Banner } from '@workampo/ui/feedback'
import { Page } from '@workampo/ui/layout'
import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { errorKeyOf } from '#app/use-cases/_shared/error-key/error-key'
import {
  type MemberRow,
  useMembers,
} from '#app/use-cases/companies/members/list-members/list-members.hook'
import { useUnits } from '#app/use-cases/companies/units/list-units/list-units.hook'
import { useCompanyContext } from '#app/use-cases/companies/workspace/read-context/read-context.hook'
import { useDocumentTitle } from '../../../_shared/document-title/document-title'
import { useRouteDrawer } from '../../../_shared/drawer/route-drawer/route-drawer'
import { LoadError } from '../../../_shared/load-error'
import { useSettledValue } from '../../../_shared/settled-value.hook'
import { useListLabels } from '../../../_shared/use-list-labels'
import {
  useCurrentView,
  useSavedViews,
  useSavedViewsConfig,
} from '../_shared/saved-views/saved-views.hook'
import { WorkspaceIcons } from '../_shared/workspace-icons'
import { useTeamListConfig } from './list/_shared/team-list-config'
import { MemberRecord } from './record/record'
import { TeamInvitationDrawers } from './team.invitation-drawers'
import { useTeamInvitations } from './team.invitations.hook'
import { useTeamPeople } from './team.people.hook'
import { teamQuery } from './team.search'

const teamRoute = getRouteApi('/c/$slug/team')

// Empresa › Equipo: the people of the company with their accesses and who is invited; whoever administers only some units
// sees the people of those. The search, the filters, the order, the page and what is open are in the address.
export function TeamPage() {
  const { t } = useTranslation('team')
  const { slug } = teamRoute.useParams()
  const address: Record<string, unknown> = teamRoute.useSearch()
  const saved = useSavedViews({ slug, table: 'core.members', address })
  const navigate = useNavigate()
  const labels = useListLabels()
  const record = useRouteDrawer('member')
  const invitation = useRouteDrawer('invitation')
  const panel = useRouteDrawer('panel')
  const units = useUnits(slug).data?.items ?? []
  const company = useCompanyContext(slug)
  const [figuresOpen, setFiguresOpen] = useFiguresOpen('team')
  const { hrefOf: hrefOfMember } = record
  const { hrefOf: hrefOfInvitation } = invitation
  const onOpen = (row: MemberRow) =>
    row.invitation ? invitation.open(row.invitation.altKey ?? row.id) : people.open(row.id)
  const own = useTeamListConfig({
    slug,
    company: company.data?.name ?? '',
    hrefOf: useCallback(
      ({ id, invitation }: MemberRow) =>
        invitation ? hrefOfInvitation(invitation.altKey ?? id) : hrefOfMember(id),
      [hrefOfInvitation, hrefOfMember],
    ),
    handlers: {
      onOpen,
      onGive: ({ id }) => people.give(id),
      onRemove: ({ id }) => people.askRemoval(id),
      onRenew: (invited) => void invitations.renewal.one(invited),
      onCancel: (invited) => invitations.ask(invited),
      onRenewMany: (ids) => invitations.renewal.many(ids),
    },
  })
  // The config needs what the API counts and the API needs the state, which does not depend on it.
  const state = listStateFromSearch(useSavedViewsConfig(own.config, saved), saved.search)
  const q = useSettledValue(state.q)
  const members = useMembers({ slug, query: teamQuery({ ...state, q }) })
  const invitations = useTeamInvitations({
    slug,
    state,
    rows: members.data?.items ?? [],
    units,
  })
  const people = useTeamPeople({ state, units, kept: invitations })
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
        ...(invitation.value !== undefined && { invitation: invitation.value }),
        ...(panel.value !== undefined && { panel: panel.value }),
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

  const { renewal, open, items } = invitations
  const mayInvite = units.some((unit) => unit.isActive && unit.manageInside)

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
      actionsStay
      actions={
        mayInvite && (
          <Button aria-haspopup="dialog" onClick={() => panel.open('invite')}>
            {WorkspaceIcons.plus}
            {t('page.invite')}
          </Button>
        )
      }
    >
      {members.isRefetchError && loadError}
      {renewal.warning !== null && (
        <Banner
          variant="warning"
          action={
            <Button variant="secondary" size="small" onClick={renewal.closeWarning}>
              {t('renewal.close')}
            </Button>
          }
        >
          {renewal.warning}
        </Banner>
      )}
      <DataList
        config={config}
        state={state}
        onStateChange={change}
        data={members.data && { ...members.data, items }}
        kept={invitations.kept}
        removing={invitations.removing}
        holdFlash={[record, invitation, panel].some(({ value }) => value !== undefined)}
        busy={members.isPlaceholderData || q !== state.q}
        labels={labels}
        savedViews={saved.actions}
        figuresOpen={figuresOpen}
        onFiguresOpenChange={setFiguresOpen}
        onRowOpen={onOpen}
        openId={record.value ?? open?.id}
      />
      {record.value !== undefined && (
        <MemberRecord
          key={record.value}
          slug={slug}
          userId={record.value}
          row={items.find((row) => row.id === record.value)}
          task={people.taskOf(record.value)}
          startChange={people.startChange(record.value)}
          onRemoved={people.removed(record.value)}
          onLost={people.lost}
        />
      )}
      <TeamInvitationDrawers slug={slug} invitations={invitations} />
    </Page>
  )
}
