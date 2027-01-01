import { queryOptions, useQuery } from '@tanstack/react-query'
import type { ApiClient } from '../../../_shared/api-client'
import { useApiClient } from '../../../_shared/api-client-context'
import { readFirstSteps } from '../../_api/first-steps.api'
import { firstStepsQueryKey } from '../../_api/query-keys'

export type FirstSteps = Awaited<ReturnType<typeof readFirstSteps>>

// What the page's loader has just brought is not asked for again as the page draws.
const JUST_READ_MS = 2_000

export const areAllDone = (steps: FirstSteps | undefined) =>
  steps?.items.every(({ isDone }) => isDone) ?? false

// Also for the home's loader, which runs outside React. A step done is never undone, so with all of them done there is
// nothing left to ask.
export function firstStepsQueryOptions(client: ApiClient, slug: string) {
  return queryOptions({
    queryKey: firstStepsQueryKey(slug),
    queryFn: () => readFirstSteps(client, slug),
    staleTime: ({ state }) => (areAllDone(state.data) ? Number.POSITIVE_INFINITY : JUST_READ_MS),
  })
}

export function useReadFirstSteps(slug: string, { enabled }: { enabled: boolean }) {
  return useQuery({ ...firstStepsQueryOptions(useApiClient(), slug), enabled })
}
