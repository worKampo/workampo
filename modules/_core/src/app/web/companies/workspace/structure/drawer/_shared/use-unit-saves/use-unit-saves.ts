import { useTranslation } from 'react-i18next'
import type { UnitList, UnitRow } from '#app/use-cases/companies/units/units.types'
import { useUpdateUnit } from '#app/use-cases/companies/units/update-unit/update-unit.hook'
import { kindOf } from '#domain/companies/units/unit-kind/unit-kind'
import { parseUnitKind, parseUnitName } from '#domain/companies/units/unit-name/unit-name'
import { useKindField } from '../../../_shared/use-kind-field/use-kind-field'

// The two data of a record that save by themselves, as `SavedField` takes them: what was written is checked with the
// API's own rules and sent. A type of the core written in any way shows then with its name.
export function useUnitSaves({
  slug,
  units,
  row,
}: {
  slug: string
  units: UnitList
  row: UnitRow
}) {
  const { t } = useTranslation('structure')
  const update = useUpdateUnit(slug)
  const { nameOf, misplacedIn } = useKindField(units)

  const sendName = async (text: string, from: string | null) => {
    const parsed = parseUnitName(text)
    if (!parsed.ok) return { error: t(`errors.name_${parsed.reason}`) }
    const { changes } = await update.mutateAsync({
      id: row.id,
      input: { name: parsed.value },
      edited: { shown: (unit) => unit.name, from, mine: parsed.value },
    })

    return { changes, value: parsed.value }
  }

  const sendKind = async (text: string, from: string | null) => {
    const parsed = parseUnitKind(text)
    if (!parsed.ok) return { error: t(`errors.kind_${parsed.reason}`) }
    const kind = kindOf(parsed.value)
    const misplaced = kind === row.kind ? undefined : misplacedIn(parsed.value, row.parentId)
    if (misplaced) return { error: misplaced }
    const value = nameOf(kind)
    const { changes } = await update.mutateAsync({
      id: row.id,
      input: { kind: parsed.value },
      edited: { shown: (unit) => nameOf(unit.kind), from, mine: value },
    })

    return { changes, value }
  }

  return {
    name: { send: sendName, saved: t('record.name_saved'), refusals: NAME_REFUSALS },
    kind: { send: sendKind, saved: t('record.kind_saved'), refusals: KIND_REFUSALS },
  }
}

// What the API answers when a value is taken or cannot go there: it stays in the field with its message, no toast.
const NAME_REFUSALS = ['companies:errors.unit_name_taken'] as const
const KIND_REFUSALS = ['companies:errors.unit_kind_misplaced'] as const
