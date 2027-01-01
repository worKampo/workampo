import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useApiClient } from '../../../_shared/api-client-context'
import { type Edited, saveOnVersion } from '../../../_shared/edit-version/edit-version'
import { unitsQueryKey } from '../../_api/unit-query-keys'
import { updateUnit } from '../../_api/units.api'
import type { UnitList, UnitRow } from '../units.types'

type UpdateUnitVariables = {
  id: string
  input: { name?: string; kind?: string }
  edited?: Edited<UnitRow>
}

// Rename or change the kind, one field at a time from the field that saves itself, or both. One after another, so two
// quick changes of one person do not meet: the second goes with the version the first one left.
export function useUpdateUnit(slug: string) {
  const client = useApiClient()
  const queryClient = useQueryClient()
  const queryKey = unitsQueryKey(slug)

  return useMutation({
    scope: { id: `company-units ${slug}` },
    mutationFn: ({ id, input, edited }: UpdateUnitVariables) =>
      saveOnVersion({
        row: () =>
          queryClient.getQueryData<UnitList>(queryKey)?.items.find((unit) => unit.id === id),
        // Also with the page closed: a change under way still has to know what is there.
        refresh: () =>
          queryClient.refetchQueries({ queryKey, type: 'all' }, { throwOnError: true }),
        edited,
        send: (version) => updateUnit(client, { slug, id, input: { ...input, version } }),
      }),
    onSuccess: ({ changes: _, ...saved }, { id }) => {
      // The list says it at once, and with its version, also when reading it again fails.
      queryClient.setQueryData<UnitList>(
        queryKey,
        (list) =>
          list && {
            ...list,
            items: list.items.map((unit) => (unit.id === id ? { ...unit, ...saved } : unit)),
          },
      )

      return queryClient.invalidateQueries({ queryKey })
    },
  })
}
