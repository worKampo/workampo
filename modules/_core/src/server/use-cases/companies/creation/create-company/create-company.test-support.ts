import { env, exports } from 'cloudflare:workers'
import { expect } from 'vitest'
import { createApp } from '../../../_shared/http/create-app'
import { mountProviderPages } from '../../../_shared/identity/provider-registry'
import { newEmail, newIp } from '../../../_shared/testing/api-requests'
import { me, sessionToken, signIn } from '../../../access/access.test-support'
import { coreApi } from '../../../contract'
import { parseCoreEnv } from '../../../env'

export const ORIGIN = 'https://app.test'
export const valid = { name: 'Northwind Logistics', defaultLanguage: 'es', userName: 'Ana' }

export type Company = { id: string; slug: string; name: string; url: string }

export const newSlug = (prefix = 'northwind') => `${prefix}-${crypto.randomUUID().slice(0, 8)}`

export async function newSession() {
  const token = sessionToken(await signIn({ email: newEmail() }))
  const { id } = await (await me(token)).json<{ id: string }>()

  return { token, userId: id }
}

// A string body is sent as is; a null key sends no Idempotency-Key; bindings go through app.request.
export function post(
  token: string | undefined,
  {
    body,
    key = crypto.randomUUID(),
    ip = newIp(),
    headers = {},
    bindings,
  }: {
    body: unknown
    key?: string | null
    ip?: string
    headers?: Record<string, string>
    bindings?: typeof env
  },
) {
  const init = {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'CF-Connecting-IP': ip,
      ...(token && { Cookie: `__Host-session=${token}` }),
      ...(key !== null && { 'Idempotency-Key': key }),
      ...headers,
    },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  }

  return bindings
    ? createApp({ parseEnv: parseCoreEnv, routes: coreApi, pages: [mountProviderPages] }).request(
        `${ORIGIN}/api/companies`,
        init,
        bindings,
      )
    : exports.default.fetch(`${ORIGIN}/api/companies`, init)
}

export async function expectProblem(
  response: Response,
  { status, code }: { status: number; code: string },
) {
  expect(response.status).toBe(status)
  expect(response.headers.get('Content-Type')).toContain('application/problem+json')
  expect(await response.json()).toMatchObject({ code })
}

// Rows of `table` whose `column` is `value`, in the database that holds the table.
export async function count(table: string, [column, value]: [string, unknown]) {
  const db = ['core_units', 'core_assignments', 'core_company_profiles'].includes(table)
    ? env.DB_SHARD_1
    : env.DB_GLOBAL
  const row = await db
    .prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE ${column} = ?`)
    .bind(value)
    .first<{ n: number }>()

  return row?.n
}

export const companiesWithSlug = (slug: string) => count('core_companies', ['slug', slug])
export const companiesOf = (userId: string) => count('core_members', ['user_id', userId])

export async function shardRows(tenantId: string) {
  return {
    units: await count('core_units', ['tenant_id', tenantId]),
    assignments: await count('core_assignments', ['tenant_id', tenantId]),
    profiles: await count('core_company_profiles', ['tenant_id', tenantId]),
  }
}

export function context(token: string, slug: string) {
  return exports.default.fetch(`${ORIGIN}/api/t/${slug}/`, {
    headers: { Cookie: `__Host-session=${token}` },
  })
}
