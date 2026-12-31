import type { ApiClient } from '../../_shared/api-client'
import { send } from '../../_shared/api-error/api-error'

export async function listOwnerCandidates(client: ApiClient, slug: string) {
  const response = await send(() =>
    client.api.t[':slug']['owner-candidates'].$get({ param: { slug } }),
  )

  return await response.json()
}

export async function transferOwnership(
  client: ApiClient,
  { slug, userId }: { slug: string; userId: string },
) {
  await send(() => client.api.t[':slug'].transfer.$post({ param: { slug }, json: { userId } }))
}
