import type { ApiClient } from '../../_shared/api-client'
import { ApiError, send } from '../../_shared/api-error/api-error'

export type HistoryFilter = 'area' | 'action' | 'actorId' | 'targetId' | 'unitId'

// What the page asks for: the order, how many each time, the filters (one of several values each) and the period, `from`
// in it and `to` out (instants; the API's last 30 days without them).
export type HistoryRequest = {
  sort: string
  pageSize: number
  from?: string | undefined
  to?: string | undefined
  filters?: Partial<Record<HistoryFilter, string[]>> | undefined
}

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

// Puts back what a change replaced; the id of the entry the undo leaves.
export async function undoChange(client: ApiClient, { slug, id }: { slug: string; id: string }) {
  if (!ID.test(id)) throw new ApiError({ code: 'companies.not_found', status: 404 })

  const response = await send(() =>
    client.api.t[':slug'].history[':id'].undo.$post({ param: { slug, id } }),
  )

  return await response.json()
}

export async function listHistory(
  client: ApiClient,
  { slug, request, cursor }: { slug: string; request: HistoryRequest; cursor?: string | undefined },
) {
  const { sort, pageSize, from, to, filters = {} } = request
  const response = await send(() =>
    client.api.t[':slug'].history.$get({
      param: { slug },
      query: {
        sort,
        pageSize: String(pageSize),
        ...Object.fromEntries(
          Object.entries(filters).map(([id, values]) => [`f.${id}`, values.join(',')]),
        ),
        ...(from !== undefined && { 'f.from': from }),
        ...(to !== undefined && { 'f.to': to }),
        ...(cursor !== undefined && { cursor }),
      },
    }),
  )

  return await response.json()
}

// Who the filters offer: the people its entries name.
export async function listHistoryPeople(client: ApiClient, { slug }: { slug: string }) {
  const response = await send(() =>
    client.api.t[':slug']['history-participants'].$get({ param: { slug } }),
  )

  return await response.json()
}
