import { useTranslation } from 'react-i18next'
import { errorKeyOf } from '#app/use-cases/_shared/error-key'
import { useReactivateUnit } from '#app/use-cases/companies/units/deactivate-unit/deactivate-unit.hook'
import type { UnitList } from '#app/use-cases/companies/units/units.types'
import { useToast } from '../../../../_shared/toast/toast'
import { focusTitleIfLost } from './page-title-focus'

// «Reactivar» runs at once, with no question: it gives nothing to anyone but the unit itself (what it holds stays off
// until each one is reactivated). It answers with a toast, or says why not (the unit above is off).
export function useReactivate(slug: string, units: UnitList | undefined) {
  const { t } = useTranslation('structure')
  const { t: te } = useTranslation(['companies', 'access', 'api', 'common'])
  const toast = useToast()
  const { mutate } = useReactivateUnit(slug)

  return (id: string) => {
    const name = units?.items.find((row) => row.id === id)?.name ?? ''
    mutate(
      { id },
      {
        onSuccess: () => {
          toast({ tone: 'success', text: t('off.back', { name }) })
          focusTitleIfLost()
        },
        onError: (error) => toast({ tone: 'error', text: te(errorKeyOf(error)) }),
      },
    )
  }
}
