import type { ApiClient } from '../../_shared/api-client'
import { send } from '../../_shared/api-error/api-error'

export async function readFirstSteps(client: ApiClient, slug: string) {
  const response = await send(() => client.api.t[':slug']['first-steps'].$get({ param: { slug } }))

  return await response.json()
}

export async function confirmCompany(client: ApiClient, slug: string) {
  await send(() => client.api.t[':slug']['first-steps'].confirm.$post({ param: { slug } }))
}

export async function confirmStructure(client: ApiClient, slug: string) {
  await send(() =>
    client.api.t[':slug']['first-steps']['confirm-structure'].$post({ param: { slug } }),
  )
}
