import type { UseMutationResult } from '@tanstack/react-query'
import type { AskVariables } from '#app/use-cases/companies/_api/limit-requests.api'
import type { useUnitLimit } from '#app/use-cases/companies/units/read-unit-limit/read-unit-limit.hook'

// What the limit counts, for the texts that name it.
export type LimitOf = 'people' | 'places' | 'companies'

// A limit as the API answers it, with its request.
export type AskableLimit = NonNullable<ReturnType<typeof useUnitLimit>['data']>

export type Ask = Pick<UseMutationResult<unknown, unknown, AskVariables>, 'mutateAsync'> & {
  isPending: boolean
}
