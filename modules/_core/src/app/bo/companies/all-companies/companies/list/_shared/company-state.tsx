import type { CompanyRow } from '#app/use-cases/companies/backoffice/list-all-companies/list-all-companies.hook'
import { Row } from '../../../../../../web/_shared/layout/_shared/row'
import { AsksMoreBadge } from '../../../../../_shared/limits/asks-more-badge'
import { StateBadge } from '../../_shared/state-badge'

// How a company is and, when it does, that it asks for more.
export function CompanyState({ row }: { row: CompanyRow }) {
  return (
    <Row gap="xs" wrap>
      <StateBadge state={row.state} />
      {row.asksMore && <AsksMoreBadge />}
    </Row>
  )
}
