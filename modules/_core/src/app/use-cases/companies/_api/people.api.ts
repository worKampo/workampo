import type { ApiClient } from '../../_shared/api-client'
import { send } from '../../_shared/api-error/api-error'

export async function readPerson(
  client: ApiClient,
  { slug, userId }: { slug: string; userId: string },
) {
  const response = await send(() =>
    client.api.t[':slug'].people[':userId'].$get({ param: { slug, userId } }),
  )

  return await response.json()
}
