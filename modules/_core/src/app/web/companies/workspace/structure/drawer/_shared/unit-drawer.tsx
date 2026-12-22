import { CopyButton } from '@workampo/ui/actions'
import { Avatar, Text } from '@workampo/ui/content'
import { Tabs } from '@workampo/ui/layout'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useUnitAccess } from '#app/use-cases/companies/units/unit-access/unit-access.hook'
import type { UnitList } from '#app/use-cases/companies/units/units.types'
import { useCopy } from '../../../../../_shared/copy/copy.hook'
import { RouteDrawer } from '../../../../../_shared/drawer/route-drawer/route-drawer'
import { Row } from '../../../../../_shared/layout/_shared/row'
import { useRecordTab } from '../../../../../_shared/tabs/record-tab/record-tab.hook'
import { placeName } from '../../unit-tree/unit-tree'
import { UnitAccess } from './unit-access'
import { UnitGeneral } from './unit-general'

// A unit's record. «Accesos» shows only where the person manages inside it (others do not see who has access);
// nothing is edited where the person only reads.
export function UnitDrawer({
  slug,
  units,
  id,
  onMove,
  onDeactivate,
}: {
  slug: string
  units: UnitList
  id: string
  onMove: (id: string) => void
  onDeactivate: (id: string) => void
}) {
  const { t } = useTranslation('structure')
  const { copyText } = useCopy()
  const row = units.items.find((unit) => unit.id === id && !unit.isRoot)
  // The title stays as the record opened: renaming it here saves at once and the dialog keeps its name until closed.
  const [opened] = useState(row?.name ?? '')
  // The tab is in the URL and stays while another unit opens; whoever cannot see «Accesos» reads «General».
  const [tab, setTab] = useRecordTab(row?.manageInside ? ['general', 'access'] : ['general'])
  // The tab's count; the tab's own panel asks the same, so the answer is shared.
  const access = useUnitAccess({ slug, id, enabled: row?.manageInside === true })
  if (!row) return null

  const tabs = [
    { id: 'general', label: t('record.general') },
    ...(row.manageInside
      ? [
          {
            id: 'access',
            label: access.data
              ? t('record.access_count', { count: access.data.here.length })
              : t('record.access'),
          },
        ]
      : []),
  ]
  const meta = (
    <Row wrap>
      <Text size="xs" tone="muted">
        {t('record.sub', { kind: row.kind, parent: placeName(units.items, row.parentId) })}
      </Text>
      {row.code && (
        <>
          <Text size="xs" tone="muted">
            {row.code}
          </Text>
          <CopyButton
            label={t('record.copy_code', { code: row.code })}
            onCopy={() => void copyText(row.code ?? '')}
          />
        </>
      )}
    </Row>
  )

  return (
    <RouteDrawer
      param="unit"
      type="record"
      readOnly={!row.manage}
      title={opened}
      avatar={<Avatar kind="company" name={opened} size="lg" />}
      meta={meta}
    >
      <Tabs items={tabs} value={tab} onChange={setTab} label={t('record.tabs')} idPrefix="unit">
        {tab === 'access' ? (
          <UnitAccess slug={slug} id={row.id} />
        ) : (
          <UnitGeneral
            slug={slug}
            units={units}
            row={row}
            onMove={onMove}
            onDeactivate={onDeactivate}
          />
        )}
      </Tabs>
    </RouteDrawer>
  )
}
