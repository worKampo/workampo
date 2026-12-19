import { env } from 'cloudflare:workers'
import { newEmail } from '@workampo/server/testing/api-requests'
import { expect, vi } from 'vitest'
import {
  type Company,
  newSession,
  newSlug,
  post,
  valid,
} from '../creation/create-company/create-company.test-support'

// Ticket #455, PR 2: the people, companies and rows the copy tests start from and read, in local D1.

export async function createCompany(
  token: string,
  { body = {}, bindings }: { body?: Record<string, unknown>; bindings?: typeof env } = {},
) {
  const response = await post(token, {
    body: { ...valid, slug: newSlug(), ...body },
    ...(bindings && { bindings }),
  })
  expect(response.status).toBe(201)

  return response.json<Company>()
}

// A person with `count` companies of their own, all in shard-1, created through the API.
export async function personWithCompanies(count: number) {
  const session = await newSession()
  const companies: Company[] = []
  for (let i = 0; i < count; i++) companies.push(await createCompany(session.token))

  return { ...session, companies }
}

// Makes `userId` an active member of `tenantId`: the index row in DB_GLOBAL and the member in the shard,
// as an invitation would leave them.
export async function addMember(tenantId: string, userId: string) {
  const id = crypto.randomUUID()
  const at = '2026-12-19T00:00:00.000Z'
  await env.DB_GLOBAL.prepare(
    "INSERT INTO core_memberships (id, tenant_id, user_id, status, main_role, created_at, updated_at, updated_by) VALUES (?, ?, ?, 'active', 'member', ?, ?, ?)",
  )
    .bind(id, tenantId, userId, at, at, userId)
    .run()
  await env.DB_SHARD_1.prepare(
    "INSERT INTO core_members (id, tenant_id, user_id, status, name, email, avatar_key, alt_key, copied_at, created_at, updated_at, updated_by) VALUES (?, ?, ?, 'active', NULL, ?, NULL, NULL, ?, ?, ?, ?)",
  )
    .bind(id, tenantId, userId, newEmail(), at, at, at, userId)
    .run()

  return id
}

type MemberCopy = {
  name: string | null
  email: string
  avatar_key: string | null
  alt_key: string | null
  copied_at: string
}

export const memberCopy = (tenantId: string, userId: string) =>
  env.DB_SHARD_1.prepare(
    'SELECT name, email, avatar_key, alt_key, copied_at FROM core_members WHERE tenant_id = ? AND user_id = ?',
  )
    .bind(tenantId, userId)
    .first<MemberCopy>()

type RootCopy = { name: string | null; logo_key: string | null; copied_at: string | null }

export const rootCopy = (tenantId: string) =>
  env.DB_SHARD_1.prepare(
    'SELECT name, logo_key, copied_at FROM core_units WHERE tenant_id = ? AND parent_id IS NULL',
  )
    .bind(tenantId)
    .first<RootCopy>()

export const userRow = (userId: string) =>
  env.DB_GLOBAL.prepare(
    'SELECT name, email, avatar_key, alt_key, updated_at FROM core_users WHERE id = ?',
  )
    .bind(userId)
    .first<{
      name: string | null
      email: string
      avatar_key: string | null
      alt_key: string | null
      updated_at: string
    }>()

export const companyRow = (tenantId: string) =>
  env.DB_GLOBAL.prepare('SELECT name, logo_key, updated_at FROM core_companies WHERE id = ?')
    .bind(tenantId)
    .first<{ name: string; logo_key: string | null; updated_at: string }>()

export const setCopiedAt = (
  { tenantId, userId }: { tenantId: string; userId: string },
  copiedAt: string,
) =>
  env.DB_SHARD_1.prepare(
    'UPDATE core_members SET copied_at = ? WHERE tenant_id = ? AND user_id = ?',
  )
    .bind(copiedAt, tenantId, userId)
    .run()

// The dead letters whose stored body names `id` (a user or a company).
export const deadLetters = (id: string) =>
  env.DB_GLOBAL.prepare('SELECT body, created_at FROM core_dead_letters WHERE body LIKE ?')
    .bind(`%${id}%`)
    .all<{ body: string; created_at: string }>()

// Every console call the code under test makes, to check that no message body reaches a log.
export function captureLogs() {
  const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((method) =>
    vi.spyOn(console, method).mockImplementation(() => undefined),
  )

  return {
    text: () =>
      spies
        .flatMap((spy) => spy.mock.calls.flat())
        .map((arg) =>
          arg instanceof Error ? `${arg.message}\n${arg.stack}` : (JSON.stringify(arg) ?? ''),
        )
        .join('\n'),
    restore: () => {
      for (const spy of spies) spy.mockRestore()
    },
  }
}
