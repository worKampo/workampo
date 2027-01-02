import { Text } from '@workampo/ui/content'
import { useTranslation } from 'react-i18next'
import type { CompanyRow } from '#app/use-cases/companies/backoffice/list-all-companies/list-all-companies.hook'
import { Row } from '../../../../../../web/_shared/layout/_shared/row'
import { Stack } from '../../../../../../web/_shared/layout/_shared/stack'
import { Moment } from '../../../../../_shared/moment'
import { StateBadge } from '../../_shared/state-badge'
import { CompanyCell } from './company-cell'

// A company on a phone: its name, whose it is and, under it, how it is and since when.
export function CompanyCard({
  row,
  href,
  onOpen,
}: {
  row: CompanyRow
  href: string
  onOpen: () => void
}) {
  const { t } = useTranslation('backoffice')
  const { owner, state, createdAt } = row
  const whose = owner && [owner.name, owner.email].filter(Boolean).join(' · ')

  return (
    <Stack gap="sm">
      <CompanyCell row={row} query="" href={href} onOpen={onOpen}>
        <bdi>{whose ?? t('companies.no_owner')}</bdi>
      </CompanyCell>
      <Text as="div" size="xs" tone="muted">
        <Row wrap>
          <StateBadge state={state} />
          <Moment at={createdAt} />
        </Row>
      </Text>
    </Stack>
  )
}
