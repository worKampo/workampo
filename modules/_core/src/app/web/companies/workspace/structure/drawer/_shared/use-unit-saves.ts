import type { AutoFieldResult } from '@workampo/ui/forms'
import { useTranslation } from 'react-i18next'
import { errorKeyOf } from '#app/use-cases/_shared/error-key/error-key'
import type { UnitList, UnitRow } from '#app/use-cases/companies/units/units.types'
import { useUpdateUnit } from '#app/use-cases/companies/units/update-unit/update-unit.hook'
import { kindOf } from '#domain/companies/units/unit-kind/unit-kind'
import { parseUnitKind, parseUnitName } from '#domain/companies/units/unit-name/unit-name'
import { useToast } from '../../../../../_shared/toast/toast'
import { useKindField } from '../../_shared/use-kind-field/use-kind-field'

type Parse = typeof parseUnitName

// What the API answers when a value is taken or cannot go there: it stays in the field with its message, no toast.
const FIELD_ERRORS = [
  'companies:errors.unit_name_taken',
  'companies:errors.unit_kind_misplaced',
] as const

// The two fields of a record that save by themselves: what was written is checked with the API's own rules, sent,
// and answered with a toast. A type of the core written in any way shows then with its name.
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
  const { t: te } = useTranslation(['companies', 'access', 'api', 'common'])
  const update = useUpdateUnit(slug)
  const toast = useToast()
  const { nameOf, misplacedIn } = useKindField(units)

  const save =
    ({ field, parse, saved }: { field: 'name' | 'kind'; parse: Parse; saved: string }) =>
    async (text: string): Promise<AutoFieldResult> => {
      const parsed = parse(text)
      if (!parsed.ok) return { status: 'invalid', error: t(`errors.${field}_${parsed.reason}`) }
      const misplaced =
        field === 'kind' && kindOf(parsed.value) !== row.kind
          ? misplacedIn(parsed.value, row.parentId)
          : undefined
      if (misplaced) return { status: 'invalid', error: misplaced }
      try {
        await update.mutateAsync({ id: row.id, input: { [field]: parsed.value } })
        toast({ tone: 'success', text: saved })
        return {
          status: 'saved',
          ...(field === 'kind' && { value: nameOf(kindOf(parsed.value)) }),
        }
      } catch (error) {
        const key = errorKeyOf(error)
        const inField = FIELD_ERRORS.find((code) => code === key)
        if (inField) return { status: 'invalid', error: te(inField) }
        toast({
          tone: 'error',
          text: key === 'api:errors.too_many_changes' ? te(key) : t('record.save_failed'),
        })
        return { status: 'failed' }
      }
    }

  return {
    saveName: save({ field: 'name', parse: parseUnitName, saved: t('record.name_saved') }),
    saveKind: save({ field: 'kind', parse: parseUnitKind, saved: t('record.kind_saved') }),
  }
}
