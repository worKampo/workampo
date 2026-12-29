import { useTranslation } from 'react-i18next'
import { errorKeyOf } from '#app/use-cases/_shared/error-key/error-key'
import { useReactivateUnit } from '#app/use-cases/companies/units/deactivate-unit/deactivate-unit.hook'
import type { UnitList } from '#app/use-cases/companies/units/units.types'
import { focusTitleIfLost } from '../../../../../_shared/page-title-focus/page-title-focus'
import { useToast } from '../../../../../_shared/toast/toast'

// «Reactivar» runs at once, with no question: it gives nothing to anyone but the unit itself (what it holds stays off
// until each one is reactivated). It answers with a toast, or says why not (the unit above is off).
export function useReactivate(slug: string, units: UnitList | undefined) {
  const { t } = useTranslation('structure')
  const { t: te } = useTranslation(['companies', 'access', 'api', 'common'])
  const toast = useToast()
  const { mutateAsync } = useReactivateUnit(slug)

  return (id: string) => {
    const name = units?.items.find((row) => row.id === id)?.name ?? ''
    // Each reactivation reports its own result: a second one started meanwhile would replace per-call callbacks.
    mutateAsync({ id }).then(
      () => {
        toast({ tone: 'success', text: t('off.back', { name }) })
        focusTitleIfLost()
      },
      (error: unknown) => toast({ tone: 'error', text: te(errorKeyOf(error)) }),
    )
  }
}
