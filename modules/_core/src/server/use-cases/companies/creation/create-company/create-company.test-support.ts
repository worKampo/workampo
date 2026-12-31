import { env, exports } from 'cloudflare:workers'
import { createApp } from '@workampo/server/http/create-app'
import { newEmail, newIp } from '@workampo/server/testing/api-requests'
import { expect } from 'vitest'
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
    ? createApp({ parseEnv: parseCoreEnv, routes: coreApi, pages: [] }).request(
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
  const db = ['core_unit', 'core_member_access', 'core_company_config'].includes(table)
    ? env.DB_SHARD_1
    : env.DB_GLOBAL
  const row = await db
    .prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE ${column} = ?`)
    .bind(value)
    .first<{ n: number }>()

  return row?.n
}

export const companiesWithSlug = (slug: string) => count('core_company', ['slug', slug])
export const companiesOf = (userId: string) => count('core_user_membership', ['user_id', userId])

export async function shardRows(tenantId: string) {
  return {
    units: await count('core_unit', ['tenant_id', tenantId]),
    accesses: await count('core_member_access', ['tenant_id', tenantId]),
    profiles: await count('core_company_config', ['tenant_id', tenantId]),
  }
}

export function context(token: string, slug: string) {
  return exports.default.fetch(`${ORIGIN}/api/t/${slug}/`, {
    headers: { Cookie: `__Host-session=${token}` },
  })
}
