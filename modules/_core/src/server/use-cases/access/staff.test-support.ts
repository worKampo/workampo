import { createExecutionContext, waitOnExecutionContext } from 'cloudflare:test'
import { env } from 'cloudflare:workers'
import { createApp } from '@workampo/server/http/create-app'
import { newEmail, newIp } from '@workampo/server/testing/api-requests'
import type { StaffRole } from '#domain/access/staff'
import { boApi } from '../contract'
import { type BoBindings, parseBoEnv } from '../env'
import { FAKE_VALID_CODE } from './identity/_shared/fake-identities'

// The backoffice's Worker as apps/bo builds it, over the databases of the tests.

const BO = 'https://bo.test'
const app = createApp({ parseEnv: parseBoEnv, routes: boApi, pages: [] })

type BoRequest = {
  method?: string
  body?: unknown
  cookie?: string | undefined
  ip?: string
  headers?: Record<string, string>
  bindings?: Partial<Record<keyof BoBindings, unknown>>
}

export async function bo(
  path: string,
  { method = 'GET', body, cookie, ip = newIp(), headers, bindings }: BoRequest = {},
) {
  const ctx = createExecutionContext()
  const response = await app.request(
    `${BO}/api${path}`,
    {
      method,
      headers: {
        Origin: BO,
        'CF-Connecting-IP': ip,
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...(cookie && { Cookie: cookie }),
        ...headers,
      },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    },
    { ...env, ...bindings },
    ctx,
  )
  await waitOnExecutionContext(ctx)

  return response
}

export const askCode = (email: string, options: BoRequest = {}) =>
  bo('/sign-in-codes', { ...options, method: 'POST', body: { email } })

export const enter = (
  email: string,
  { code = FAKE_VALID_CODE, ...options }: BoRequest & { code?: string } = {},
) => bo('/sessions', { ...options, method: 'POST', body: { email, code } })

export function staffCookie(response: Response) {
  const token = /__Host-bo-session=([^;]+)/.exec(response.headers.get('Set-Cookie') ?? '')?.[1]

  return token ? `__Host-bo-session=${token}` : undefined
}

/** A member of the team who has never entered: only their email is known. */
export async function expectStaff(role: StaffRole, email = newEmail()) {
  const id = crypto.randomUUID()
  const at = new Date().toISOString()
  if (role === 'owner')
    await env.DB_GLOBAL.prepare("DELETE FROM core_staff WHERE role = 'owner'").run()
  await env.DB_GLOBAL.prepare(
    'INSERT INTO core_staff (id, pending_email, role, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
  )
    .bind(id, email, role, at, at)
    .run()

  return { id, email }
}

/** A member of the team already inside. */
export async function staffInside(role: StaffRole) {
  const member = await expectStaff(role)

  return { ...member, cookie: staffCookie(await enter(member.email)) }
}
