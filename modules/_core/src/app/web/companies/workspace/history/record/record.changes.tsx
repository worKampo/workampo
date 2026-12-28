import { CardList } from '@workampo/ui/content'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { HistoryEntry } from '#app/use-cases/companies/history/_shared/history.types'
import { BeforeAfter } from '../../../../_shared/record/_shared/before-after'
import { RecordSection } from '../../../../_shared/record/record-section/record-section'
import { RecordValue } from './record.value'

const FIELDS = [
  'name',
  'kind',
  'parent',
  'status',
  'owner',
  'member',
  'membership',
  'role',
  'unit',
] as const
const isField = (field: string): field is (typeof FIELDS)[number] =>
  (FIELDS as readonly string[]).includes(field)

// `children` go last, under the changes.
export function RecordChanges({
  changes,
  children,
}: {
  changes: HistoryEntry['changes']
  children?: ReactNode
}) {
  const { t } = useTranslation('history')
  if (changes.length === 0) return null

  return (
    <RecordSection title={t('record.changes')}>
      <CardList>
        {changes.map(({ field, type, before, after }, index) => (
          <BeforeAfter
            // Someone with several accesses has a role and a unit for each. An entry never changes, nor its order.
            key={`${field} ${index}`}
            // One this version of the web has no name for still shows what it was and what it is.
            field={isField(field) ? t(`record.fields.${field}`) : t('record.fields.other')}
            becomes={t('record.becomes')}
            {...(before !== null && {
              before: <RecordValue type={type} value={before} ofPerson={field === 'membership'} />,
            })}
            after={<RecordValue type={type} value={after} />}
          />
        ))}
      </CardList>
      {children}
    </RecordSection>
  )
}
