import type {
  CompanyRequestKey,
  PersonRequestKey,
} from '#domain/companies/platform-settings/limit-request/limit-request'
import type { ApiClient } from '../../_shared/api-client'
import { send } from '../../_shared/api-error/api-error'

// How many in total and what for. A key per attempt, so a retry of the same attempt is the same request.
export type AskVariables = { asked: number; purpose: string; idempotencyKey: string }

export async function askForCompany(
  client: ApiClient,
  args: AskVariables & { slug: string; key: CompanyRequestKey },
) {
  const { slug, idempotencyKey, ...json } = args
  const response = await send(() =>
    client.api.t[':slug'].requests.$post({
      param: { slug },
      header: { 'idempotency-key': idempotencyKey },
      json,
    }),
  )

  return await response.json()
}

export async function askForPerson(
  client: ApiClient,
  args: AskVariables & { key: PersonRequestKey },
) {
  const { idempotencyKey, ...json } = args
  const response = await send(() =>
    client.api.requests.$post({ header: { 'idempotency-key': idempotencyKey }, json }),
  )

  return await response.json()
}
