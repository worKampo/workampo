import type { UserRow } from '#app/use-cases/access/backoffice/list-all-users/list-all-users.hook'
import { Row } from '../../../../../../web/_shared/layout/_shared/row'
import { AsksMoreBadge } from '../../../../../_shared/limits/asks-more-badge'
import { ActiveBadge } from './active-badge'

// How an account is and, when it does, that it asks for more.
export function UserState({ row }: { row: UserRow }) {
  return (
    <Row gap="xs" wrap>
      <ActiveBadge />
      {row.asksMore && <AsksMoreBadge />}
    </Row>
  )
}
