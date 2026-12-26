import type { APIRequestContext } from '@playwright/test'

// What the isolation scenarios compare two answers by.

type Answer = { status: number; body: string; headers: [string, string][] }

// What a caller can compare: status, body and headers, without the ones that change per response.
export async function answerOf(
  api: APIRequestContext,
  { method, path }: { method: string; path: string },
): Promise<Answer> {
  const response = await api.fetch(path, {
    method,
    ...(method !== 'GET' && method !== 'HEAD' && { data: {} }),
  })
  const headers = response
    .headersArray()
    .map(({ name, value }): [string, string] => [name.toLowerCase(), value])
    .filter(([name]) => !['date', 'cf-ray', 'x-app-version'].includes(name))
    .sort(([a], [b]) => a.localeCompare(b))

  return { status: response.status(), body: await response.text(), headers }
}
