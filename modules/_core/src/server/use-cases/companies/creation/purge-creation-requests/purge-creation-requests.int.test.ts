import { env, exports } from 'cloudflare:workers'
import { newEmail } from '@workampo/server/testing/api-requests'
import { expect, it } from 'vitest'
import { me, sessionToken, signIn } from '../../../access/access.test-support'
import { purgeCreationRequests } from './purge-creation-requests.logic'

const ORIGIN = 'https://app.test'
const NOW = new Date()
const DAY = 24 * 60 * 60 * 1000

type Company = { id: string; slug: string }

async function createCompany({ daysAgo }: { daysAgo: number }) {
  const token = sessionToken(await signIn({ email: newEmail() }))
  await me(token)
  const slug = `purge-${crypto.randomUUID().slice(0, 8)}`
  const response = await exports.default.fetch(`${ORIGIN}/api/companies`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: `__Host-session=${token}`,
      'Idempotency-Key': crypto.randomUUID(),
    },
    body: JSON.stringify({ name: 'Purge Test', slug, defaultLanguage: 'es', userName: 'Ana' }),
  })
  expect(response.status).toBe(201)
  const company = await response.json<Company>()
  await env.DB_GLOBAL.prepare(
    'UPDATE core_company_creation_requests SET created_at = ? WHERE tenant_id = ?',
  )
    .bind(new Date(NOW.getTime() - daysAgo * DAY).toISOString(), company.id)
    .run()

  return company
}

const loseShardPart = (company: Company) =>
  env.DB_SHARD_1.batch(
    ['core_assignments', 'core_company_profiles', 'core_units'].map((table) =>
      env.DB_SHARD_1.prepare(`DELETE FROM ${table} WHERE tenant_id = ?`).bind(company.id),
    ),
  )

async function hasRequest(company: Company) {
  return !!(await env.DB_GLOBAL.prepare(
    'SELECT 1 FROM core_company_creation_requests WHERE tenant_id = ?',
  )
    .bind(company.id)
    .first())
}

it('removes only the requests over 7 days whose company is complete or no longer live', async () => {
  const oldComplete = await createCompany({ daysAgo: 8 })
  const oldHalf = await createCompany({ daysAgo: 30 })
  await loseShardPart(oldHalf)
  const recent = await createCompany({ daysAgo: 6 })
  const oldDeleting = await createCompany({ daysAgo: 8 })
  await loseShardPart(oldDeleting)
  await env.DB_GLOBAL.prepare("UPDATE core_companies SET status = 'deleting' WHERE id = ?")
    .bind(oldDeleting.id)
    .run()

  await purgeCreationRequests(env, NOW)

  expect(await hasRequest(oldComplete)).toBe(false)
  expect(await hasRequest(oldDeleting)).toBe(false)
  // A half-created company keeps it, so its creator can still complete it (#161).
  expect(await hasRequest(oldHalf)).toBe(true)
  expect(await hasRequest(recent)).toBe(true)
})

it('a second run changes nothing', async () => {
  const oldComplete = await createCompany({ daysAgo: 8 })
  const oldHalf = await createCompany({ daysAgo: 30 })
  await loseShardPart(oldHalf)
  const recent = await createCompany({ daysAgo: 6 })

  await purgeCreationRequests(env, NOW)
  await purgeCreationRequests(env, NOW)

  expect(await hasRequest(oldComplete)).toBe(false)
  expect(await hasRequest(oldHalf)).toBe(true)
  expect(await hasRequest(recent)).toBe(true)
})
