import type { ApiClient } from '../../_shared/api-client'
import { send } from '../../_shared/api-error/api-error'
import { pathId } from './_shared/path-id'

export async function readPerson(
  client: ApiClient,
  { slug, userId }: { slug: string; userId: string },
) {
  const response = await send(() =>
    client.api.t[':slug'].people[':id'].$get({ param: { slug, id: pathId(userId) } }),
  )

  return await response.json()
}
