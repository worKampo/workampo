import type { AutoFieldResult } from '@workampo/ui/forms'
import { useTranslation } from 'react-i18next'
import { errorKeyOf } from '#app/use-cases/_shared/error-key/error-key'
import { useUpdateUnit } from '#app/use-cases/companies/units/update-unit/update-unit.hook'
import { parseUnitKind, parseUnitName } from '#domain/companies/units/unit-name/unit-name'
import { useToast } from '../../../../../_shared/toast/toast'

type Parse = typeof parseUnitName

// The two fields of a record that save by themselves: what was written is checked with the API's own rules, sent,
// and answered with a toast. A name that a sibling holds stays in the field with its message, no toast.
export function useUnitSaves({ slug, id }: { slug: string; id: string }) {
  const { t } = useTranslation('structure')
  const { t: te } = useTranslation(['companies', 'access', 'api', 'common'])
  const update = useUpdateUnit(slug)
  const toast = useToast()

  const save =
    ({ field, parse, saved }: { field: 'name' | 'kind'; parse: Parse; saved: string }) =>
    async (text: string): Promise<AutoFieldResult> => {
      const parsed = parse(text)
      if (!parsed.ok) return { status: 'invalid', error: t(`errors.${field}_${parsed.reason}`) }
      try {
        await update.mutateAsync({ id, input: { [field]: parsed.value } })
        toast({ tone: 'success', text: saved })
        return { status: 'saved' }
      } catch (error) {
        const key = errorKeyOf(error)
        if (key === 'companies:errors.unit_name_taken') {
          return { status: 'invalid', error: te('companies:errors.unit_name_taken') }
        }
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
