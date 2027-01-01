import { Button, RiskyAction, RiskyActions } from '@workampo/ui/actions'
import { Avatar } from '@workampo/ui/content'
import { DataField } from '@workampo/ui/forms'
import { useTranslation } from 'react-i18next'
import type { UnitList, UnitRow } from '#app/use-cases/companies/units/units.types'
import { Row } from '../../../../../_shared/layout/_shared/row'
import { Stack } from '../../../../../_shared/layout/_shared/stack'
import { SavedField } from '../../../_shared/saved-field/saved-field'
import { placeName } from '../../../_shared/unit-tree/unit-tree'
import { useKindField } from '../../_shared/use-kind-field/use-kind-field'
import {
  KIND_INPUT_MAX,
  NAME_INPUT_MAX,
} from '../unit-create-drawer/unit-create-drawer.input-limits'
import { useUnitSaves } from './use-unit-saves/use-unit-saves'

// «Ficha»: the name and the type save by themselves where the person manages the unit; elsewhere they only read.
// Where it sits is read here and changed with «Mover…», which asks first what the move changes.
export function UnitGeneral({
  slug,
  units,
  row,
  onMove,
  onDeactivate,
}: {
  slug: string
  units: UnitList
  row: UnitRow
  onMove: (id: string) => void
  onDeactivate: (id: string) => void
}) {
  const { t } = useTranslation('structure')
  const { name, kind } = useUnitSaves({ slug, units, row })
  const { nameOf, suggestionsIn } = useKindField(units)
  const readOnly = !row.manage
  const parent = placeName(units.items, row.parentId)
  const labels = {
    edit: t('record.name_edit'),
    hint: t('record.hint'),
    saved: t('record.saved'),
    save: t('record.save'),
    discard: t('record.discard'),
  }

  return (
    <Stack gap="md">
      <SavedField
        slug={slug}
        {...name}
        label={t('record.name')}
        value={row.name}
        maxLength={NAME_INPUT_MAX}
        readOnly={readOnly}
        keepSpaces
        labels={labels}
      />
      <SavedField
        slug={slug}
        {...kind}
        label={t('record.kind')}
        value={nameOf(row.kind)}
        suggestions={suggestionsIn(row.parentId)}
        help={t('record.kind_help')}
        maxLength={KIND_INPUT_MAX}
        readOnly={readOnly}
        labels={{ ...labels, edit: t('record.kind_edit') }}
      />
      <DataField label={t('record.inside')}>
        {/* The button sits level with the value, not with the label above it. */}
        <Row justify="between">
          <Row gap="sm">
            <Avatar kind="company" name={parent} size="sm" />
            <span>{parent}</span>
          </Row>
          {row.manage && (
            <Button variant="secondary" size="small" onClick={() => onMove(row.id)}>
              {t('record.move')}
            </Button>
          )}
        </Row>
      </DataField>
      {row.manage && row.isActive && (
        <RiskyActions label={t('record.risky')}>
          <RiskyAction onClick={() => onDeactivate(row.id)}>
            {t('record.deactivate', { name: row.name })}
          </RiskyAction>
        </RiskyActions>
      )}
    </Stack>
  )
}
