import type { ListConfig } from '@workampo/ui/data'
import { useCallback, useEffect, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import type {
  UserRow,
  UsersPage,
} from '#app/use-cases/access/backoffice/list-all-users/list-all-users.hook'
import { allUsersList } from '#domain/access/all-users-list'
import { ActiveBadge } from './active-badge'
import { CompaniesCell } from './companies-cell'
import { UserCard } from './user-card'
import { UserCell } from './user-cell'
import { usersFilters } from './users-filters'

// The table of every account. `withCompanies` is the same one with the companies that can be filtered by, which come
// with the list.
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
          cell: () => <ActiveBadge />,
        },
      ],
      select: { bulk: [], print: { title: t('users.title') } },
      card: (row) => <UserCard row={row} {...link(row)} />,
      search: {
        label: t('users.list.search'),
        placeholder: t('users.list.search_placeholder'),
      },
      filters: usersFilters(t, []),
      // No view of one's own here, nor anything to export.
      menu: ['columns', 'sort', 'reset'],
      export: 'off',
      emptyText: t('users.list.empty_text'),
    }
  }, [t, hrefOf])

  const withCompanies = useCallback(
    (companies: UsersPage['companies'] | undefined): ListConfig<UserRow> => ({
      ...config,
      filters: usersFilters(t, companies ?? []),
    }),
    [config, t],
  )

  return { config, withCompanies }
}
