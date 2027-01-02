import { type ListQuery, listQueryParams } from '@workampo/protocol/list-query'
import type { InferRequestType } from 'hono/client'
import { SETTING_KEYS } from '#domain/companies/platform-settings/platform-settings'
import { type ApiClient, backofficeClient } from '../../_shared/api-client'
import { send } from '../../_shared/api-error/api-error'
import { pathId } from './_shared/path-id'
import type { SettingOwner } from './platform-settings-query-keys'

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

// What a company or a person uses of each of their limits.
export async function readLimits(client: ApiClient, { kind, id }: SettingOwner) {
  const { companies, users } = backofficeClient(client).api
  const param = { id: pathId(id) }
  const response = await send(() =>
    kind === 'company'
      ? companies[':id'].limits.$get({ param })
      : users[':id'].limits.$get({ param }),
  )

  return await response.json()
}

export async function readCompanyHistory(client: ApiClient, id: string) {
  const param = { id: pathId(id) }
  const { companies } = backofficeClient(client).api
  const response = await send(() => companies[':id'].history.$get({ param }))

  return await response.json()
}

export async function readPersonHistory(client: ApiClient, id: string) {
  const param = { id: pathId(id) }
  const { users } = backofficeClient(client).api
  const response = await send(() => users[':id'].history.$get({ param }))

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

// How many companies and people wait for an answer.
export async function readPendingRequests(client: ApiClient) {
  const response = await send(() => backofficeClient(client).api.requests.$get())

  return await response.json()
}

// The answer to who asked for a higher limit when it is left as it is.
export async function declineRequest(client: ApiClient, args: { id: string; reason: string }) {
  const { requests } = backofficeClient(client).api
  await send(() =>
    requests[':id'].decline.$post({ param: { id: args.id }, json: { reason: args.reason } }),
  )
}

export async function removeException(
  client: ApiClient,
  args: { id: string; input: { reason: string; version: number } },
) {
  const param = settingId(args.id)
  await send(() => settingsOf(client)[':id'].remove.$post({ param, json: args.input }))
}
