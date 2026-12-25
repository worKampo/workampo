import type { ViewState, ViewTable } from '#domain/companies/views/saved-view/saved-view'
import type { ApiClient } from '../../_shared/api-client'
import { send } from '../../_shared/api-error/api-error'

type Where = { slug: string }

export async function listViews(client: ApiClient, { slug, table }: Where & { table: ViewTable }) {
  const response = await send(() =>
    client.api.t[':slug'].views.$get({ param: { slug }, query: { table } }),
  )

  return await response.json()
}

export async function createView(
  client: ApiClient,
  args: Where & {
    input: { table: ViewTable; name: string; state: ViewState }
    idempotencyKey: string
  },
) {
  const response = await send(() =>
    client.api.t[':slug'].views.$post({
      param: { slug: args.slug },
      header: { 'idempotency-key': args.idempotencyKey },
      json: args.input,
    }),
  )

  return await response.json()
}

export async function updateView(
  client: ApiClient,
  args: Where & { id: string; input: { name?: string; state?: ViewState } },
) {
  const response = await send(() =>
    client.api.t[':slug'].views[':id'].$patch({
      param: { slug: args.slug, id: args.id },
      json: args.input,
    }),
  )

  return await response.json()
}

export async function deleteView(client: ApiClient, { slug, id }: Where & { id: string }) {
  await send(() => client.api.t[':slug'].views[':id'].$delete({ param: { slug, id } }))
}

export async function rememberView(
  client: ApiClient,
  { slug, ...input }: Where & { table: ViewTable; view: string },
) {
  await send(() => client.api.t[':slug'].views.last.$patch({ param: { slug }, json: input }))
}
