import type { ListConfig, ListView } from '@workampo/ui/data'
import { useCallback, useEffect, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import type {
  UserRow,
  UsersPage,
} from '#app/use-cases/access/backoffice/list-all-users/list-all-users.hook'
import { allUsersList } from '#domain/access/all-users-list'
import { AsksMoreBadge } from '../../../../../_shared/limits/asks-more-badge'
import { USER_VIEWS } from '../../users.search'
import { CompaniesCell } from './companies-cell'
import { UserCard } from './user-card'
import { UserCell } from './user-cell'
import { UserState } from './user-state'
import { usersFilters } from './users-filters'

// The table of every account. `withPage` is the same one with what comes with the list: the companies that can be
// filtered by, and the figures.
export function useUsersListConfig({
  onOpen,
  hrefOf,
}: {
  // A new function on each draw, so it is read when a name is pressed.
  onOpen: (row: UserRow) => void
  // The address of the record of an account, by its code.
  hrefOf: (code: string) => string
}) {
  const { t } = useTranslation('backoffice')
  const latest = useRef(onOpen)
  useEffect(() => {
    latest.current = onOpen
  })

  const config = useMemo((): ListConfig<UserRow> => {
    const link = (row: UserRow) => ({
      href: hrefOf(row.altKey ?? row.id),
      onOpen: () => latest.current(row),
    })

    return {
      spec: allUsersList,
      noun: {
        one: t('users.list.noun_singular'),
        many: t('users.list.noun_plural'),
        none: t('users.list.noun_none'),
        all: t('users.list.all'),
      },
      rowId: (row) => row.id,
      rowName: (row) => row.name || row.email,
      columns: [
        {
          id: 'name',
          label: t('users.list.person'),
          width: 320,
          locked: true,
          sort: 'text',
          cell: (row, query) => <UserCell row={row} query={query} {...link(row)} />,
        },
        {
          id: 'company',
          label: t('users.list.companies'),
          width: 300,
          sort: 'text',
          cell: (row) => <CompaniesCell row={row} />,
        },
        {
          id: 'state',
          label: t('users.list.state'),
          width: 150,
          cell: (row) => <UserState row={row} />,
        },
      ],
      select: { bulk: [], print: { title: t('users.title') } },
      card: (row) => <UserCard row={row} {...link(row)} />,
      search: {
        label: t('users.list.search'),
        placeholder: t('users.list.search_placeholder'),
      },
      filters: usersFilters(t, []),
      views: [
        {
          id: 'asking',
          label: t('asking.people'),
          fig: t('asking.figure'),
          status: <AsksMoreBadge />,
          set: USER_VIEWS.asking,
        },
        {
          id: 'all',
          label: t('users.list.all'),
          fig: t('users.list.all_figure'),
          set: USER_VIEWS.all,
        },
      ],
      startView: 'all',
      // No view of one's own here, nor anything to export.
      menu: ['columns', 'sort', 'reset'],
      export: 'off',
      emptyText: t('users.list.empty_text'),
    }
  }, [t, hrefOf])

  const withPage = useCallback(
    (page: UsersPage | undefined): ListConfig<UserRow> => ({
      ...config,
      filters: usersFilters(t, page?.companies ?? []),
      views: (config.views ?? []).map((view) => withValue(view, page?.counts)),
    }),
    [config, t],
  )

  return { config, withPage }
}

// A figure counts every account, whatever the search and the filters.
function withValue(view: ListView, counts: UsersPage['counts'] | undefined): ListView {
  if (!counts) return view
  const { some = 0, none = 0 } = counts.companies ?? {}
  const values: Record<string, number> = { asking: counts.asks?.more ?? 0, all: some + none }

  return { ...view, value: values[view.id] ?? 0 }
}
