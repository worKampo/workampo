import { hc } from 'hono/client'
import type { AppType, BoAppType } from '#server/use-cases/contract'

// fetch is injected: the web passes the browser's, the mobile app its own, tests a fake.
export function createApiClient({
  baseUrl,
  clientVersion,
  fetch,
}: {
  baseUrl: string
  clientVersion: string
  fetch: typeof globalThis.fetch
}) {
  return hc<AppType>(baseUrl, { fetch, headers: { 'X-Client-Version': clientVersion } })
}

export type ApiClient = ReturnType<typeof createApiClient>

// The same client, typed with what only the backoffice's API answers. A client knows no routes, only their types: the
// backoffice's pages get theirs here, and the app's never see them.
export const backofficeClient = (client: ApiClient) =>
  client as unknown as ReturnType<typeof hc<BoAppType>>
