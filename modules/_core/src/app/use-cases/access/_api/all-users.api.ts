import { type ListQuery, listQueryParams } from '@workampo/protocol/list-query'
import { type ApiClient, backofficeClient } from '../../_shared/api-client'
import { ApiError, send } from '../../_shared/api-error/api-error'

const ID = /^[\w-]+$/

export async function listAllUsers(client: ApiClient, query: ListQuery) {
  const response = await send(() =>
    backofficeClient(client).api.users.$get({ query: listQueryParams(query) }),
  )

  return await response.json()
}

// `id`: its id or its code. It comes from the address, which anybody writes: with a slash or a `..` it would be another
// path of the API, so one that cannot be an id is of nobody.
export async function readUserRecord(client: ApiClient, id: string) {
  if (!ID.test(id)) throw new ApiError({ code: 'api.not_found', status: 404 })
  const response = await send(() =>
    backofficeClient(client).api.users[':id'].$get({ param: { id } }),
  )

  return await response.json()
}
