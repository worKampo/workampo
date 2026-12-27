import { CopyLine } from '@workampo/ui/actions'
import { Avatar, Text } from '@workampo/ui/content'
import { Tabs } from '@workampo/ui/layout'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useUnitAccess } from '#app/use-cases/companies/units/unit-access/unit-access.hook'
import type { UnitList } from '#app/use-cases/companies/units/units.types'
import { useCompanyContext } from '#app/use-cases/companies/workspace/read-context/read-context.hook'
import { useCopy } from '../../../../../_shared/copy/copy.hook'
import { RouteDrawer } from '../../../../../_shared/drawer/route-drawer/route-drawer'
import { useRecordTab } from '../../../../../_shared/tabs/record-tab/record-tab.hook'
import { LatestChanges } from '../../../_shared/latest-changes/latest-changes'
import { placeName } from '../../../_shared/unit-tree/unit-tree'
import { useKindName } from '../../../_shared/use-kind-name'
import { UnitAccess } from '../unit-access/unit-access'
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
  const nameOf = useKindName()
  const { copyText } = useCopy()
  const row = units.items.find((unit) => unit.id === id && !unit.isRoot)
  // The title stays as the record opened: renaming it here saves at once and the dialog keeps its name until closed.
  const [opened] = useState(row?.name ?? '')
  // The tab is in the URL and stays while another unit opens; whoever cannot see «Accesos» reads «Ficha».
  // «Historial» is, as its page, the owners' and the administrators' of the whole company.
  const role = useCompanyContext(slug).data?.role
  const seesHistory = role === 'owner' || role === 'admin'
  const [tab, setTab] = useRecordTab([
    'general',
    ...(row?.manageInside ? ['access'] : []),
    ...(seesHistory ? ['history'] : []),
  ])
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
    ...(seesHistory ? [{ id: 'history', label: t('history.tab') }] : []),
  ]
  const { code } = row
  const place = (
    <Text size="xs" tone="muted">
      {t('record.sub', { kind: nameOf(row.kind), parent: placeName(units.items, row.parentId) })}
    </Text>
  )
  const meta = code ? (
    <CopyLine label={t('record.copy_code', { code })} onCopy={() => void copyText(code)}>
      {place}
      <Text size="xs" tone="muted">
        {code}
      </Text>
    </CopyLine>
  ) : (
    place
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
        {tab === 'access' && <UnitAccess slug={slug} id={row.id} />}
        {tab === 'history' && (
          <LatestChanges
            slug={slug}
            of={{ unit: row.id }}
            lead={t('history.lead')}
            allLabel={t('history.all_label')}
          />
        )}
        {tab === 'general' && (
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
