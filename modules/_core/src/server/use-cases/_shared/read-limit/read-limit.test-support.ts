import { env } from 'cloudflare:workers'

const AT = '2027-01-01T00:00:00.000Z'

// What the backoffice will write (#828): a limit changed for everyone, a company, a person or a person in a company.
// Null is no limit.
export async function changeLimitTo(
  value: number | null,
  {
    key,
    tenantId = null,
    userId = null,
  }: { key: string; tenantId?: string | null; userId?: string | null },
) {
  await env.DB_GLOBAL.batch([
    env.DB_GLOBAL.prepare(
      'DELETE FROM core_platform_setting WHERE key = ? AND tenant_id IS ? AND user_id IS ?',
    ).bind(key, tenantId, userId),
    env.DB_GLOBAL.prepare(
      "INSERT INTO core_platform_setting (id, key, tenant_id, user_id, value, created_at, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, 'staff')",
    ).bind(
      crypto.randomUUID(),
      key,
      tenantId,
      userId,
      value === null ? null : String(value),
      AT,
      AT,
    ),
  ])
}
