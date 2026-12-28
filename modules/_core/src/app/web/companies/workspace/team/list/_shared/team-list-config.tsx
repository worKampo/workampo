import type { ListConfig, ListView } from '@workampo/ui/data'
import { useCallback, useEffect, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import type {
  MemberRow,
  MembersPage,
} from '#app/use-cases/companies/members/list-members/list-members.hook'
import { useUnits } from '#app/use-cases/companies/units/list-units/list-units.hook'
import type { UnitRow } from '#app/use-cases/companies/units/units.types'
import { MEMBER_ROLES, membersList } from '#domain/companies/members-list'
import { textOf } from '../../_shared/row-match/row-match'
import { StateBadge } from '../../_shared/state-badge'
import type { Invited } from '../../renewal/renewal.hook'
import { TEAM_VIEWS } from '../../team.search'
import { AccessCell } from './access-cell'
import { PersonCell } from './person-cell'
import { PersonRowMenu } from './person-row-menu'
import { TeamCard } from './team-card'
import { teamFilters, withoutRare } from './team-filters'

const NO_UNITS: UnitRow[] = []

type Counts = MembersPage['counts'] | undefined

type Handlers = {
  onOpen: (row: MemberRow) => void
  onGive: (row: MemberRow) => void
  onRemove: (row: MemberRow) => void
  onRenew: (invited: Invited) => void
  onCancel: (invited: Invited) => void
  // The rows that stay chosen.
  onRenewMany: (ids: string[]) => Promise<string[]>
}

// The table of the people and of who is invited. `withCounts` is the same one with what the API counts of everybody the
// reader sees: the figures, and «Sin acceso» and «Desactivado» among the filters only when somebody is in them.
export function useTeamListConfig({
  slug,
  company,
  hrefOf,
  handlers,
}: {
  slug: string
  company: string
  // The address of the record of a row.
  hrefOf: (row: MemberRow) => string
  // New functions on each draw, so they are read when they are pressed.
  handlers: Handlers
}) {
  const { t } = useTranslation(['team', 'companies'])
  const units = useUnits(slug).data?.items ?? NO_UNITS
  const latest = useRef(handlers)
  useEffect(() => {
    latest.current = handlers
  })

  const config = useMemo((): ListConfig<MemberRow> => {
    const opener = (row: MemberRow) => () => latest.current.onOpen(row)

    return {
      spec: membersList,
      noun: {
        one: t('list.noun_singular'),
        many: t('list.noun_plural'),
        none: t('list.noun_none'),
        all: t('list.noun_all'),
      },
      rowId: (row) => row.id,
      rowName: (row) => row.name || row.email,
      columns: [
        {
          id: 'name',
          label: t('list.person'),
          width: 360,
          locked: true,
          sort: 'text',
          cell: (row, query) => (
            <PersonCell row={row} query={query} href={hrefOf(row)} onOpen={opener(row)} />
          ),
        },
        {
          id: 'role',
          label: t('list.access'),
          width: 280,
          sort: 'state',
          cell: (row) => <AccessCell row={row} units={units} />,
        },
        {
          id: 'state',
          label: t('list.state'),
          width: 160,
          sort: 'state',
          cell: (row) => <StateBadge state={row.status} />,
        },
      ],
      select: {
        bulk: [
          {
            id: 'renew',
            label: t('invitation.renew'),
            act: (ids) => latest.current.onRenewMany(ids),
          },
        ],
      },
      actions: {
        label: t('list.actions'),
        cell: (row) => (
          <PersonRowMenu
            row={row}
            onGive={(person) => latest.current.onGive(person)}
            onRemove={(person) => latest.current.onRemove(person)}
            onRenew={(invited) => latest.current.onRenew(invited)}
            onCancel={(invited) => latest.current.onCancel(invited)}
          />
        ),
      },
      card: (row) => <TeamCard row={row} units={units} href={hrefOf(row)} onOpen={opener(row)} />,
      search: {
        label: t('list.search'),
        placeholder: t('list.search_placeholder'),
        text: textOf,
      },
      filters: teamFilters(t, units),
      views: [
        { id: 'all', label: t('list.noun_all'), fig: t('list.members'), set: TEAM_VIEWS.all },
        {
          id: 'managers',
          label: t('list.managers'),
          fig: t('list.managers'),
          set: TEAM_VIEWS.managers,
        },
        {
          id: 'invited',
          label: t('list.pending_invitations'),
          fig: t('list.pending_invitations'),
          set: TEAM_VIEWS.invited,
        },
        { id: 'active', label: t('list.active_members'), set: TEAM_VIEWS.active },
      ],
      startView: 'all',
      // Inviting from a file: declared here, drawn with ticket 418.
      import: { template: 'invitations.csv' },
      emptyText: t('list.empty_text', { company }),
    }
  }, [t, company, units, hrefOf])

  const withCounts = useCallback(
    (counts: Counts): ListConfig<MemberRow> => ({
      ...config,
      ...(config.filters && { filters: withoutRare(config.filters, counts) }),
      views: (config.views ?? []).map((view) => withValue(view, counts)),
    }),
    [config],
  )

  return { config, withCounts }
}

// A figure counts everybody the reader sees with one of its roles or states, whatever the search and the filters.
function withValue(view: ListView, counts: Counts): ListView {
  if (!counts) return view
  const { state, role = MEMBER_ROLES } = view.set
  const counted = state ? { of: counts.state, values: state } : { of: counts.role, values: role }
  const value = counted.values.reduce((sum, key) => sum + (counted.of?.[key] ?? 0), 0)

  return { ...view, value }
}
