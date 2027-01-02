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
  type UserRow,
  useAllUsers,
} from '#app/use-cases/access/backoffice/list-all-users/list-all-users.hook'
import { useDocumentTitle } from '../../../../web/_shared/document-title/document-title'
import { useRouteDrawer } from '../../../../web/_shared/drawer/route-drawer/route-drawer'
import { LoadError } from '../../../../web/_shared/load-error'
import { useSettledValue } from '../../../../web/_shared/settled-value.hook'
import { useListLabels } from '../../../../web/_shared/use-list-labels'
import { useUsersListConfig } from './list/_shared/users-list-config'
import { UserRecord } from './record/record'
import { usersQuery } from './users.search'

// Clientes › Usuarios: every account, for worKampo's team, only to look at. The search, the filters, the order, the page
// and the account that is open are in the address.
export function UsersPage() {
  const { t } = useTranslation('backoffice')
  const address: Record<string, unknown> = useSearch({ strict: false })
  const navigate = useNavigate()
  const labels = useListLabels()
  const record = useRouteDrawer('user')
  const [figuresOpen, setFiguresOpen] = useFiguresOpen('accounts')
  const onOpen = (row: UserRow) => record.open(row.altKey ?? row.id)
  const own = useUsersListConfig({ onOpen, hrefOf: record.hrefOf })
  const state = listStateFromSearch(own.config, address)
  const q = useSettledValue(state.q)
  const users = useAllUsers(usersQuery({ ...state, q }))
  const config = own.withPage(users.data)
  const title = t('users.title')
  useDocumentTitle(title)

  function change(next: ListState) {
    const { page, pageSize, ...rest } = listStateToSearch(config, next)
    void navigate({
      // The app, whose addresses are the typed ones, has no such page.
      to: '/users' as string,
      search: {
        ...rest,
        // As numbers: the router quotes a text that reads as one.
        ...(page && { page: Number(page) }),
        ...(pageSize && { pageSize: Number(pageSize) }),
        ...(record.value !== undefined && { user: record.value }),
      },
      replace: true,
      resetScroll: false,
    })
  }

  const loadError = (
    <LoadError
      title={t('users.load_error')}
      detail={t('users.load_error_detail')}
      error={users.error}
      onRetry={() => void users.refetch()}
    />
  )
  const open = users.data?.items.find(({ id, altKey }) => [id, altKey].includes(record.value ?? ''))
  const drawer = record.value !== undefined && (
    <UserRecord key={record.value} id={record.value} row={open} />
  )
  // The record is another request: an account opened by its address shows also when the list fails.
  if (!users.data && users.isError)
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
          data={users.data}
          open={figuresOpen}
          onOpenChange={setFiguresOpen}
        />
      }
    >
      {users.isRefetchError && loadError}
      <DataList
        config={config}
        state={state}
        onStateChange={change}
        data={users.data}
        busy={users.isPlaceholderData || q !== state.q}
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
