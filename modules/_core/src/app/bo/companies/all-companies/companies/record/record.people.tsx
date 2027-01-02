import { defineList } from '@workampo/protocol/list-query'
import { Text } from '@workampo/ui/content'
import { DataList, defaultListState, type ListConfig } from '@workampo/ui/data'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { CompanyRecord } from '#app/use-cases/companies/backoffice/company-record/company-record.hook'
import { Badge } from '../../../../../web/_shared/layout/_shared/badge'
import { Ends } from '../../../../../web/_shared/layout/_shared/ends'
import { Row } from '../../../../../web/_shared/layout/_shared/row'
import { Stack } from '../../../../../web/_shared/layout/_shared/stack'
import { RecordButton } from '../../../../../web/_shared/record/_shared/record-button'
import { RoleBadge } from '../../../../../web/_shared/roles/role-badge/role-badge'
import { useListLabels } from '../../../../../web/_shared/use-list-labels'
import { RecordPerson } from './record.person'

type Person = CompanyRecord['people'][number]

const peopleList = defineList({
  sortable: ['name'],
  defaultSort: 'name',
  search: true,
  filters: {},
})

// Shown before «Ver N más».
const SHOWN = 5

// «Personas»: who is in the company and with which role, only to look at, and the way to their accounts.
export function RecordPeople({ company: { id, people } }: { company: CompanyRecord }) {
  const { t } = useTranslation('backoffice')
  const labels = useListLabels()
  const config = useMemo(
    (): ListConfig<Person> => ({
      spec: peopleList,
      main: false,
      limit: SHOWN,
      noun: {
        one: t('companies.record.person_singular'),
        many: t('companies.record.person_plural'),
        none: t('companies.record.person_none'),
      },
      rowId: (person) => person.id,
      columns: [],
      card: (person) => <PersonCard person={person} />,
      search: {
        label: t('companies.record.search'),
        placeholder: t('companies.record.search_placeholder'),
        text: ({ name, email }) => [name, email].filter(Boolean).join(' '),
      },
      emptyText: t('companies.record.person_empty'),
    }),
    [t],
  )
  const [state, setState] = useState(() => defaultListState(config))

  return (
    <Stack gap="sm">
      <DataList
        config={config}
        state={state}
        onStateChange={setState}
        data={{ items: people, total: people.length, counts: {} }}
        labels={labels}
      />
      {people.length > 0 && (
        <RecordButton
          // The typed addresses are the app's, which has no such page.
          to={'/users' as string}
          search={{ 'f.company': id } as never}
          onwards
        >
          {t('companies.record.see_in_users', { count: people.length })}
        </RecordButton>
      )}
      <Text size="xs" tone="muted">
        {t('companies.record.people_help')}
      </Text>
    </Stack>
  )
}

function PersonCard({ person }: { person: Person }) {
  const { t } = useTranslation('backoffice')
  const { roleKey, isSuspended } = person

  return (
    <Ends>
      <RecordPerson person={person} />
      <Row wrap>
        {isSuspended && <Badge dot>{t('companies.record.suspended')}</Badge>}
        {roleKey ? (
          <RoleBadge value={roleKey} />
        ) : (
          <Text size="xs" tone="muted">
            {t('companies.record.no_access')}
          </Text>
        )}
      </Row>
    </Ends>
  )
}
