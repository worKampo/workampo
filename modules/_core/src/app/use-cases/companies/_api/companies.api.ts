import type { Language } from '@workampo/i18n'
import { type ListQuery, listQueryParams } from '@workampo/protocol/list-query'
import type { z } from 'zod'
import type { TimeZone } from '#domain/companies/countries/countries'
import type { makeCreateCompanySchema } from '#domain/companies/creation/create-company/create-company'
import type { ApiClient } from '../../_shared/api-client'
import { send } from '../../_shared/api-error/api-error'

type SlugRoute = ApiClient['api']['t'][':slug']
type CreateCompanyInput = z.input<ReturnType<typeof makeCreateCompanySchema>>

// biome-ignore lint/complexity/useMaxParams: the key is a header, kept apart from the body it guards.
export async function createCompany(
  client: ApiClient,
  input: CreateCompanyInput,
  idempotencyKey: string,
) {
  const response = await send(() =>
    client.api.companies.$post({ json: input, header: { 'idempotency-key': idempotencyKey } }),
  )

  return await response.json()
}

export async function checkSlug(client: ApiClient, slug: string) {
  const response = await send(() => client.api.companies.availability.$get({ query: { slug } }))

  return await response.json()
}

export async function getCompanyAddress(client: ApiClient) {
  const response = await send(() => client.api.companies.address.$get())

  return await response.json()
}

export async function readOwnedLimit(client: ApiClient) {
  const response = await send(() => client.api.companies.limit.$get())

  return await response.json()
}

// hc drops the route's trailing slash under its typed `index` key; the empty key keeps it.
const companyRoute = (client: ApiClient) =>
  (client.api.t[':slug'] as unknown as Record<'', SlugRoute['index']>)['']

export async function getCompanyContext(client: ApiClient, slug: string) {
  const response = await send(() => companyRoute(client).$get({ param: { slug } }))

  return await response.json()
}

export type CompanyChange =
  { name: string } | { defaultLanguage: Language } | { timeZone: TimeZone }

// One datum at a time, with the version of its row it was made on: it answers the datum as it was saved and the next
// version, both as the context names them.
export async function updateCompany(
  client: ApiClient,
  { slug, input }: { slug: string; input: CompanyChange & { version?: number | undefined } },
) {
  const response = await send(() => companyRoute(client).$patch({ param: { slug }, json: input }))

  return await response.json()
}

export async function listMyCompanies(client: ApiClient, query: ListQuery) {
  const response = await send(() => client.api.companies.$get({ query: listQueryParams(query) }))

  return await response.json()
}
