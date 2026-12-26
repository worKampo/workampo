import { sql } from '../company-history/company-history.test-support'
import type { Company } from '../structure.test-support'

// Ticket #411: a company that has invited as many people as its window allows. The number is read from the
// configuration the local server runs with, so that none is written here.

const FILES: string = 'node:fs'
type Files = { readFileSync: (path: string, encoding: 'utf8') => string }

async function companyLimit() {
  const { readFileSync }: Files = await import(FILES)
  // Playwright's cwd is apps/web.
  const config = readFileSync('../api/wrangler.jsonc', 'utf8')
  const limit = /"RATE_LIMIT_CHANGES_PER_COMPANY":\s*"(\d+)"/.exec(config)?.[1]
  if (!limit) throw new Error('no limit of changes per company in the configuration')

  return Number(limit)
}

// Cancelled invitations of this window: they count for the limit and are nowhere in Equipo.
export async function reachInvitationLimit(company: Company) {
  const limit = await companyLimit()
  const now = new Date().toISOString()
  await sql(
    `WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ${limit}) INSERT INTO core_invitation (id, tenant_id, alt_key, email, token, status, invited_by_user_id, expires_at, idempotency_key, body_hash, created_at, updated_at, updated_by) SELECT lower(hex(randomblob(16))), '${company.id}', 'LIM-' || i, 'limit' || i || '@northwind.example', NULL, 'cancelled', 'nobody', '${now}', 'limit', 'limit', '${now}', '${now}', 'nobody' FROM n`,
  )
}
