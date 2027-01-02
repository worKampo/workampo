import { type ListQuery, listQueryParams } from '@workampo/protocol/list-query'
import { type ApiClient, backofficeClient } from '../../_shared/api-client'
import { send } from '../../_shared/api-error/api-error'
import { pathId } from './_shared/path-id'

export async function listAllCompanies(client: ApiClient, query: ListQuery) {
  const response = await send(() =>
    backofficeClient(client).api.companies.$get({ query: listQueryParams(query) }),
  )

  return await response.json()
}

// `id`: its id or its code, never its address, which the company may change.
export async function readCompanyRecord(client: ApiClient, id: string) {
  const param = { id: pathId(id) }
  const response = await send(() => backofficeClient(client).api.companies[':id'].$get({ param }))

  return await response.json()
}
