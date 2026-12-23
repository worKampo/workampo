import { Avatar } from '@workampo/ui/content'
import { useTranslation } from 'react-i18next'
import type { HistoryEntry } from '#app/use-cases/companies/history/_shared/history.types'
import { Hint } from '../../../../../_shared/layout/_shared/hint'
import { Row } from '../../../../../_shared/layout/_shared/row'
import { Stack } from '../../../../../_shared/layout/_shared/stack'
import { whereText } from './history-names'

// The first unit, and «+2» with all of them in its tooltip. In the table, with the unit's avatar; with no unit, the
// change is of the company, which is then what it is about.
export function Where({ entry, plain = false }: { entry: HistoryEntry; plain?: boolean }) {
  const { t } = useTranslation('history')
  const { units, target } = entry
  const { first, others, all } = whereText(t, units)

  return (
    <Row gap={plain ? 'xs' : 'sm'}>
      {!plain && <Avatar kind="company" name={(units[0] ?? target).name ?? undefined} size="sm" />}
      <Stack>
        <bdi>{first}</bdi>
      </Stack>
      {others > 0 && all && <Hint content={all}>+{others}</Hint>}
    </Row>
  )
}
