import { type ListQuery, listQueryParams } from '@workampo/protocol/list-query'
import type { ApiClient } from '../../_shared/api-client'
import { send } from '../../_shared/api-error/api-error'

export async function listMembers(
  client: ApiClient,
  { slug, query }: { slug: string; query: ListQuery },
) {
  const response = await send(() =>
    client.api.t[':slug'].members.$get({ param: { slug }, query: listQueryParams(query) }),
  )

  return await response.json()
}
