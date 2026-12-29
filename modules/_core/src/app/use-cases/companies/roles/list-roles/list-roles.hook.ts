import { queryOptions, useQuery } from '@tanstack/react-query'
import type { ApiClient } from '../../../_shared/api-client'
import { useApiClient } from '../../../_shared/api-client-context'
import { rolesQueryKey } from '../../_api/query-keys'
import { listRoles } from '../../_api/roles.api'

export type RoleAction = Awaited<ReturnType<typeof listRoles>>['items'][number]

export function rolesQueryOptions(client: ApiClient, slug: string) {
  return queryOptions({
    queryKey: rolesQueryKey(slug),
    queryFn: () => listRoles(client, { slug }),
  })
}

export function useRoles(slug: string) {
  return useQuery(rolesQueryOptions(useApiClient(), slug))
}
