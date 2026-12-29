import type { ApiClient } from '../../_shared/api-client'
import { send } from '../../_shared/api-error/api-error'

export async function listRoles(client: ApiClient, { slug }: { slug: string }) {
  const response = await send(() => client.api.t[':slug'].roles.$get({ param: { slug } }))

  return await response.json()
}
