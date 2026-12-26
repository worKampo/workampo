import type { ListConfig, ListView } from '@workampo/ui/data'
import { useCallback, useEffect, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import type {
  MemberRow,
  MembersPage,
} from '#app/use-cases/companies/members/list-members/list-members.hook'
import { useUnits } from '#app/use-cases/companies/units/list-units/list-units.hook'
import type { UnitRow } from '#app/use-cases/companies/units/units.types'
import { MEMBER_ROLES, membersList, NO_ROLE } from '#domain/companies/members-list'
import { placeOptions } from '../../../_shared/unit-places'
import { TEAM_VIEWS } from '../../team.search'
import { AccessCell } from './access-cell'
import { PersonCell } from './person-cell'
import { PersonRowMenu } from './person-row-menu'
import { TeamCard } from './team-card'

const NO_UNITS: UnitRow[] = []

// The units whose people the reader sees: the ones they manage from the inside, which is what the API lets them see.
const isSeen = (unit: UnitRow) => unit.isActive && unit.manageInside

// An invitation is no person of the company yet, so it opens no record of one.
export const hasRecord = ({ type }: MemberRow) => type === 'member'

type Counts = MembersPage['counts'] | undefined

// The table of the people: read-only. `withCounts` is the same one with what the API counts of everybody the reader
// sees: the figures, and «Sin acceso» among the roles only when somebody is in it.
export function useTeamListConfig({
  slug,
  company,
  onOpen,
  hrefOf,
}: {
  slug: string
  company: string
  // A new function on each draw, so it is read when it is pressed.
  onOpen: (userId: string) => void
  hrefOf: (userId: string) => string
}) {
  const { t } = useTranslation(['team', 'companies'])
  const units = useUnits(slug).data?.items ?? NO_UNITS
  const latest = useRef(onOpen)
  useEffect(() => {
    latest.current = onOpen
  })

  const config = useMemo((): ListConfig<MemberRow> => {
    const open = (userId: string) => latest.current(userId)
    const recordOf = (row: MemberRow) => (hasRecord(row) ? hrefOf(row.id) : undefined)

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
            <PersonCell row={row} query={query} href={recordOf(row)} onOpen={open} />
          ),
        },
        {
          id: 'role',
          label: t('list.access'),
          width: 280,
          sort: 'state',
          cell: (row) => <AccessCell row={row} units={units} />,
        },
      ],
      actions: { label: t('list.actions'), cell: (row) => <PersonRowMenu row={row} /> },
      card: (row) => <TeamCard row={row} units={units} href={recordOf(row)} onOpen={open} />,
      search: { label: t('list.search'), placeholder: t('list.search_placeholder') },
      filters: [
        {
          id: 'role',
          label: t('filters.role'),
          options: MEMBER_ROLES.map((role) => ({
            value: role,
            label: role === NO_ROLE ? t('list.no_access') : t(`companies:shell.roles.${role}`),
          })),
        },
        {
          id: 'unit',
          label: t('filters.unit'),
          all: t('filters.any_unit'),
          search: t('filters.search_unit'),
          options: placeOptions(units.filter(isSeen), t('list.whole_company')),
          nameOf: () => t('filters.other_unit'),
        },
      ],
      // «Miembros activos» and «Invitaciones pendientes», with the filter «Estado», come with ticket #411.
      views: [
        { id: 'all', label: t('list.noun_all'), fig: t('list.members'), set: TEAM_VIEWS.all },
        {
          id: 'managers',
          label: t('list.managers'),
          fig: t('list.managers'),
          set: TEAM_VIEWS.managers,
        },
      ],
      startView: 'all',
      emptyText: t('list.empty_text', { company }),
    }
  }, [t, company, units, hrefOf])

  const withCounts = useCallback(
    (counts: Counts): ListConfig<MemberRow> => ({
      ...config,
      ...(config.filters && {
        filters: config.filters.map((group) =>
          group.id === 'role' && !counts?.role?.[NO_ROLE]
            ? {
                ...group,
                options: group.options.filter(({ value }) => value !== NO_ROLE),
                nameOf: () => t('list.no_access'),
              }
            : group,
        ),
      }),
      views: (config.views ?? []).map((view) => withValue(view, counts)),
    }),
    [config, t],
  )

  return { config, withCounts }
}

// A figure counts everybody the reader sees with one of its roles, whatever the search and the filters.
function withValue(view: ListView, counts: Counts): ListView {
  if (!counts) return view
  const roles = view.set.role ?? MEMBER_ROLES
  const value = roles.reduce((sum, role) => sum + (counts.role?.[role] ?? 0), 0)

  return { ...view, value }
}
