import { type ListQuery, listQueryParams } from '@workampo/protocol/list-query'
import type { InferRequestType } from 'hono/client'
import { SETTING_KEYS } from '#domain/companies/platform-settings/platform-settings'
import { type ApiClient, backofficeClient } from '../../_shared/api-client'
import { send } from '../../_shared/api-error/api-error'
import { pathId } from './_shared/path-id'

type Settings = ReturnType<typeof backofficeClient>['api']['settings']

const settingsOf = (client: ApiClient): Settings => backofficeClient(client).api.settings

// A general setting goes by its key, which has a dot; an exception, by its id.
const settingId = (id: string) => ({
  id: SETTING_KEYS.some((key) => key === id) ? id : pathId(id),
})

export async function listSettings(client: ApiClient, query: ListQuery) {
  const response = await send(() => settingsOf(client).$get({ query: listQueryParams(query) }))

  return await response.json()
}

export async function readSetting(client: ApiClient, id: string) {
  const param = settingId(id)
  const response = await send(() => settingsOf(client)[':id'].$get({ param }))

  return await response.json()
}

// The create form sends a key per attempt, so a retry of the same attempt cannot create twice.
export async function createException(
  client: ApiClient,
  args: { input: InferRequestType<Settings['$post']>['json']; idempotencyKey: string },
) {
  const response = await send(() =>
    settingsOf(client).$post({
      header: { 'idempotency-key': args.idempotencyKey },
      json: args.input,
    }),
  )

  return await response.json()
}

export async function changeSetting(
  client: ApiClient,
  args: { id: string; input: { value: number | null; reason: string; version: number } },
) {
  const param = settingId(args.id)
  const response = await send(() => settingsOf(client)[':id'].$patch({ param, json: args.input }))

  return await response.json()
}

export async function removeException(
  client: ApiClient,
  args: { id: string; input: { reason: string; version: number } },
) {
  const param = settingId(args.id)
  await send(() => settingsOf(client)[':id'].remove.$post({ param, json: args.input }))
}
