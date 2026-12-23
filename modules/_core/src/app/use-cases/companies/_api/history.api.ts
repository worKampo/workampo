import type { ApiClient } from '../../_shared/api-client'
import { ApiError, send } from '../../_shared/api-error/api-error'

// What the page asks for: the order, how many each time and since when (an instant; the API's last 30 days without it).
export type HistoryRequest = { sort: string; pageSize: number; from?: string | undefined }

// The id comes from the address, which anybody writes: with a slash or a `..` it would be another path of the API.
const ID = /^[\w-]+$/

export async function readHistoryEntry(
  client: ApiClient,
  { slug, id }: { slug: string; id: string },
) {
  if (!ID.test(id)) throw new ApiError({ code: 'companies.not_found', status: 404 })

  const response = await send(() =>
    client.api.t[':slug'].history[':id'].$get({ param: { slug, id } }),
  )

  return await response.json()
}

export async function listHistory(
  client: ApiClient,
  { slug, request, cursor }: { slug: string; request: HistoryRequest; cursor?: string | undefined },
) {
  const { sort, pageSize, from } = request
  const response = await send(() =>
    client.api.t[':slug'].history.$get({
      param: { slug },
      query: {
        sort,
        pageSize: String(pageSize),
        ...(from !== undefined && { 'f.from': from }),
        ...(cursor !== undefined && { cursor }),
      },
    }),
  )

  return await response.json()
}
