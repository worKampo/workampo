import { Avatar } from '@workampo/ui/content'
import { Fragment } from 'react'
import { useTranslation } from 'react-i18next'
import type { HistoryEntry } from '#app/use-cases/companies/history/_shared/history.types'
import { whereText } from '../../../../../_shared/history-names'
import { Hint } from '../../../../../_shared/layout/_shared/hint'
import { Row } from '../../../../../_shared/layout/_shared/row'
import { Stack } from '../../../../../_shared/layout/_shared/stack'

// The first unit, and «+2» with all of them in its tooltip. In the table, with the unit's avatar; with no unit it is the
// whole company, whose name is known only when the change is about it.
export function Where({ entry, plain = false }: { entry: HistoryEntry; plain?: boolean }) {
  const { t } = useTranslation('history')
  const { units, target } = entry
  const { first, others, all } = whereText(t, units)
  const owner = units[0] ?? (target.type === 'company' ? target : undefined)

  return (
    <Row gap={plain ? 'xs' : 'sm'}>
      {!plain && owner && <Avatar kind="company" name={owner.name ?? undefined} size="sm" />}
      <Stack>
        <bdi>{first}</bdi>
      </Stack>
      {others > 0 && (
        <Hint
          content={all.map(({ id, name }, index) => (
            <Fragment key={id}>
              {index > 0 && ', '}
              <bdi>{name}</bdi>
            </Fragment>
          ))}
        >
          +{others}
        </Hint>
      )}
    </Row>
  )
}
