import { Button } from '@workampo/ui/actions'
import { CardList, Text } from '@workampo/ui/content'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { CardRow } from '../../../../../web/_shared/layout/_shared/card-row'
import { Ends } from '../../../../../web/_shared/layout/_shared/ends'
import { Row } from '../../../../../web/_shared/layout/_shared/row'
import { Stack } from '../../../../../web/_shared/layout/_shared/stack'
import { RecordName } from '../../../../../web/_shared/record/_shared/record-name'
import { useSeeMore } from '../../../../../web/_shared/see-more.hook'
import { Moment } from '../../../../_shared/moment'

const FIRST = 5

type Entry = {
  id: string
  name: string
  details: (string | null)[]
  at: string
  end?: ReactNode
}

// Things that happened to an account, the last first: five of them, and the rest on asking.
export function RecordEntries({ entries, empty }: { entries: Entry[]; empty: string }) {
  const { t } = useTranslation('lists')
  const { all, seeMore, list } = useSeeMore(FIRST)
  const visible = all ? entries : entries.slice(0, FIRST)
  const hidden = entries.length - visible.length

  if (entries.length === 0) return <Text tone="muted">{empty}</Text>

  return (
    <>
      <CardList ref={list}>
        {visible.map(({ id, name, details, at, end }) => (
          <CardRow key={id}>
            <Ends>
              <Stack>
                <RecordName>{name}</RecordName>
                <Text size="xs" tone="muted">
                  {details.filter(Boolean).map((detail) => `${detail} · `)}
                  <Moment at={at} />
                </Text>
              </Stack>
              {end}
            </Ends>
          </CardRow>
        ))}
      </CardList>
      {hidden > 0 && (
        <Row>
          <Button variant="subtle" size="small" onClick={seeMore}>
            {t('labels.see_more', { count: hidden })}
          </Button>
        </Row>
      )}
    </>
  )
}
