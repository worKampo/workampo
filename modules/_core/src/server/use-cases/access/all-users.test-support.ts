import { env } from 'cloudflare:workers'

// Accounts and companies written straight into DB_GLOBAL, the only database the backoffice's Usuarios reads.

const AT = '2026-10-28T10:00:00.000Z'

type Membership = {
  company: string
  role?: 'owner' | 'admin' | 'member' | 'viewer' | null
  status?: 'active' | 'suspended' | 'leaving'
}

export async function addCompany(name: string, altKey: string | null = null): Promise<string> {
  const id = crypto.randomUUID()
  await env.DB_GLOBAL.prepare(
    "INSERT INTO core_company (id, slug, name, alt_key, shard_id, status, created_at, updated_at, updated_by) VALUES (?, ?, ?, ?, 'shard-1', 'active', ?, ?, 'test')",
  )
    .bind(id, `c-${id}`, name, altKey, AT, AT)
    .run()

  return id
}

export async function addUser({
  name = null,
  email = `${crypto.randomUUID()}@example.com`,
  altKey = null,
  language = null,
  companies = [],
}: {
  name?: string | null
  email?: string
  altKey?: string | null
  language?: 'es' | 'en' | 'ca' | null
  companies?: Membership[]
}) {
  const id = crypto.randomUUID()
  await env.DB_GLOBAL.batch([
    env.DB_GLOBAL.prepare(
      'INSERT INTO core_user (id, email, name, alt_key, language, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    ).bind(id, email, name, altKey, language, AT, AT),
    ...companies.map(({ company, role = 'member', status = 'active' }) =>
      env.DB_GLOBAL.prepare(
        "INSERT INTO core_user_membership (id, tenant_id, user_id, status, main_role, created_at, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, 'test')",
      ).bind(crypto.randomUUID(), company, id, status, role, AT, AT),
    ),
  ])

  return { id, email }
}
