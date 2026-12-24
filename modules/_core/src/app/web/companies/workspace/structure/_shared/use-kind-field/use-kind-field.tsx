import type { Suggestion } from '@workampo/ui/forms'
import { useTranslation } from 'react-i18next'
import type { UnitList } from '#app/use-cases/companies/units/units.types'
import { coreKindOf, kindFits, kindsFor } from '#domain/companies/units/unit-kind/unit-kind'
import { useKindName } from '../../../_shared/use-kind-name'
import { kindIcon } from '../kind-icon'

const LIST_ICON_SIZE = 16

// What the type field offers and refuses for a unit inside another: the core types that can go there, with their icon,
// then the ones of its own the company already uses.
export function useKindField(units: UnitList) {
  const { t } = useTranslation('structure')
  const nameOf = useKindName()
  const placeOf = (parentId: string | null) => units.items.find(({ id }) => id === parentId)

  return {
    nameOf,
    suggestionsIn: (parentId: string | null): Suggestion[] => {
      const place = placeOf(parentId)
      const core = place ? kindsFor(place) : []

      return [
        ...core.map((kind) => ({ label: nameOf(kind), icon: kindIcon(kind, LIST_ICON_SIZE) })),
        ...units.kinds.filter((kind) => !coreKindOf(kind)),
      ]
    },
    // The field's message for a type that cannot go there.
    misplacedIn: (kind: string, parentId: string | null) => {
      const place = placeOf(parentId)
      if (!place || kindFits(kind, place)) return undefined

      return t('errors.kind_misplaced', { kind: nameOf(kind), parent: place.name })
    },
  }
}
