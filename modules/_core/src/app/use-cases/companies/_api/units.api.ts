import type { InferRequestType } from 'hono/client'
import type { ApiClient } from '../../_shared/api-client'
import { send } from '../../_shared/api-error'

type Units = ApiClient['api']['t'][':slug']['units']
type UnitRoute = Units[':id']
type Where = { slug: string }
type OfUnit = Where & { id: string }

// The routes of deactivating and reactivating, typed here while the client's own types do not carry them.
type Call = (args: { param: { slug: string; id: string } }) => Promise<Response>
type DeactivateRoutes = {
  'deactivate-preview': { $get: Call }
  deactivate: { $post: Call }
  reactivate: { $post: Call }
}
const routesOf = (client: ApiClient) =>
  client.api.t[':slug'].units[':id'] as unknown as DeactivateRoutes

// What «Desactivar…» says before it runs: the units that turn off (the unit and the active ones inside it) and
// the people who lose all the access they had.
type DeactivatePreview = { units: number; people: number }

export async function listUnits(client: ApiClient, { slug }: Where) {
  const response = await send(() => client.api.t[':slug'].units.$get({ param: { slug } }))

  return await response.json()
}

// The create form sends a key per attempt, so a retry of the same attempt cannot create twice.
export async function createUnit(
  client: ApiClient,
  args: Where & {
    input: InferRequestType<Units['$post']>['json']
    idempotencyKey: string
  },
) {
  const response = await send(() =>
    client.api.t[':slug'].units.$post({
      param: { slug: args.slug },
      header: { 'idempotency-key': args.idempotencyKey },
      json: args.input,
    }),
  )

  return await response.json()
}

export async function updateUnit(
  client: ApiClient,
  args: OfUnit & { input: { name?: string; kind?: string } },
) {
  const response = await send(() =>
    client.api.t[':slug'].units[':id'].$patch({
      param: { slug: args.slug, id: args.id },
      json: args.input,
    }),
  )

  return await response.json()
}

export async function moveUnit(client: ApiClient, args: OfUnit & { parentId: string }) {
  const response = await send(() =>
    (client.api.t[':slug'].units[':id'] as UnitRoute).move.$post({
      param: { slug: args.slug, id: args.id },
      json: { parentId: args.parentId },
    }),
  )

  return await response.json()
}

export async function getMovePreview(client: ApiClient, args: OfUnit & { parentId: string }) {
  const response = await send(() =>
    client.api.t[':slug'].units[':id']['move-preview'].$get({
      param: { slug: args.slug, id: args.id },
      query: { parentId: args.parentId },
    }),
  )

  return await response.json()
}

export async function getUnitAccess(client: ApiClient, args: OfUnit) {
  const response = await send(() =>
    client.api.t[':slug'].units[':id'].access.$get({ param: { slug: args.slug, id: args.id } }),
  )

  return await response.json()
}

export async function getDeactivatePreview(client: ApiClient, args: OfUnit) {
  const response = await send(() =>
    routesOf(client)['deactivate-preview'].$get({ param: { slug: args.slug, id: args.id } }),
  )

  return (await response.json()) as DeactivatePreview
}

export async function deactivateUnit(client: ApiClient, args: OfUnit) {
  const response = await send(() =>
    routesOf(client).deactivate.$post({ param: { slug: args.slug, id: args.id } }),
  )

  return await response.json()
}

export async function reactivateUnit(client: ApiClient, args: OfUnit) {
  const response = await send(() =>
    routesOf(client).reactivate.$post({ param: { slug: args.slug, id: args.id } }),
  )

  return await response.json()
}
