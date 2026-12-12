import { exports } from 'cloudflare:workers'
import { expect } from 'vitest'

// Requests and checks the HTTP integration tests share; they talk to the Worker as a browser would.

export function newEmail() {
  return `new-${crypto.randomUUID()}@example.com`
}

export function newIp() {
  return `2001:db8::${crypto.randomUUID().slice(0, 4)}`
}

export function postJson({
  path,
  body,
  ip = newIp(),
  cookie,
}: {
  path: string
  body: unknown
  ip?: string
  cookie?: string | undefined
}) {
  return exports.default.fetch(`https://app.test${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'CF-Connecting-IP': ip,
      ...(cookie && { Cookie: cookie }),
    },
    body: JSON.stringify(body),
  })
}

// A domain error: its status, problem+json with its code.
export async function expectProblem(
  response: Response,
  { status, code }: { status: number; code: string },
) {
  expect(response.status).toBe(status)
  expect(response.headers.get('Content-Type')).toContain('application/problem+json')
  expect(await response.json()).toMatchObject({ code })
}
