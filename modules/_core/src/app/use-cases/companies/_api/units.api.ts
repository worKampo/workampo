import type { InferRequestType } from 'hono/client'
import type { ApiClient } from '../../_shared/api-client'
import { send } from '../../_shared/api-error/api-error'

type Units = ApiClient['api']['t'][':slug']['units']
type UnitRoute = Units[':id']
type Where = { slug: string }
type OfUnit = Where & { id: string }

export async function listUnits(client: ApiClient, { slug }: Where) {
  const response = await send(() => client.api.t[':slug'].units.$get({ param: { slug } }))

  return await response.json()
}

export async function readUnitLimit(client: ApiClient, { slug }: Where) {
  const response = await send(() => client.api.t[':slug'].units.limit.$get({ param: { slug } }))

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
  args: OfUnit & { input: { name?: string; kind?: string; version?: number | undefined } },
) {
  const response = await send(() =>
    client.api.t[':slug'].units[':id'].$patch({
      param: { slug: args.slug, id: args.id },
      json: args.input,
    }),
  )

  return await response.json()
}

// The move sends back the mark of the preview the person saw: a 409 `companies.unit_preview_stale` when it is
// no longer what would happen.
export async function moveUnit(
  client: ApiClient,
  args: OfUnit & { parentId: string; previewMark: string },
) {
  const response = await send(() =>
    (client.api.t[':slug'].units[':id'] as UnitRoute).move.$post({
      param: { slug: args.slug, id: args.id },
      json: { parentId: args.parentId, previewMark: args.previewMark },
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

// What «Desactivar…» says before it runs: the units that turn off (the unit and the active ones inside it) and
// the people who lose all the access they had.
export async function getDeactivatePreview(client: ApiClient, args: OfUnit) {
  const response = await send(() =>
    client.api.t[':slug'].units[':id']['deactivate-preview'].$get({
      param: { slug: args.slug, id: args.id },
    }),
  )

  return await response.json()
}

// Like the move, it sends back the mark of the preview the person saw.
export async function deactivateUnit(client: ApiClient, args: OfUnit & { previewMark: string }) {
  const response = await send(() =>
    client.api.t[':slug'].units[':id'].deactivate.$post({
      param: { slug: args.slug, id: args.id },
      json: { previewMark: args.previewMark },
    }),
  )

  return await response.json()
}

export async function reactivateUnit(client: ApiClient, args: OfUnit) {
  const response = await send(() =>
    client.api.t[':slug'].units[':id'].reactivate.$post({
      param: { slug: args.slug, id: args.id },
    }),
  )

  return await response.json()
}
