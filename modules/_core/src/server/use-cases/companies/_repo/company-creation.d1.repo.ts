import { globalDb } from '@workampo/server/db/d1-global-db'
import { rethrowUniqueViolation } from '@workampo/server/db/unique-violation-error'
import { and, eq, isNull } from 'drizzle-orm'
import {
  companies,
  companyContacts,
  type companyCreationRequests,
  users,
} from '#server/db/schema/global.d1'
import { legacyMembers, memberships } from '#server/db/schema/global-memberships.d1'
import { companyCreationRequestRepo } from './company-creation-request.d1.repo'

type Env = { DB_GLOBAL: D1Database }

// What one creation decided to write in DB_GLOBAL; written all at once or nothing (ADR-0077). The shard
// part is company-shard-creation.d1.repo.ts: no atomicity across databases (ADR-0010).
export type GlobalCreation = {
  company: { id: string; slug: string; name: string; shardId: string; altKey: string }
  memberId: string
  userId: string
  userName?: string | undefined
  idempotencyKey: string
  bodyHash: string
  defaultLanguage: (typeof companyCreationRequests.$inferInsert)['defaultLanguage']
  at: string
}

// users belongs to access: these reads and the write below are the one decided exception, so the name
// lands with the company and the shard member gets its copy of the person.
export async function userHasName(env: Env, userId: string) {
  return !!(await personOf(env, userId))?.name
}

// The person as the shard member copies it, `copiedAt` being the users row's updated_at (ADR-0095).
export function personOf(env: Env, userId: string) {
  return globalDb(env)
    .select({
      name: users.name,
      email: users.email,
      avatarKey: users.avatarKey,
      altKey: users.altKey,
      copiedAt: users.updatedAt,
    })
    .from(users)
    .where(eq(users.id, userId))
    .get()
}

// Any status counts, including deleting: the slug stays reserved until the company is gone.
export async function slugExists(env: Env, slug: string) {
  const company = await globalDb(env)
    .select({ id: companies.id })
    .from(companies)
    .where(eq(companies.slug, slug))
    .get()

  return company !== undefined
}

// Any company's code counts, whatever its status: a code is never given twice.
export async function isCompanyAltKeyTaken(env: Env, altKey: string) {
  const company = await globalDb(env)
    .select({ id: companies.id })
    .from(companies)
    .where(eq(companies.altKey, altKey))
    .get()

  return company !== undefined
}

export async function commitGlobalCreation(env: Env, writes: GlobalCreation) {
  const db = globalDb(env)
  const { company, memberId, userId, at } = writes
  const audit = { createdAt: at, updatedAt: at, updatedBy: userId }
  const member = { id: memberId, tenantId: company.id, userId, status: 'active' as const }

  await db
    .batch([
      db.insert(companies).values({ ...company, status: 'active', ...audit }),
      // The index row shares its id with the shard member and the legacy row.
      db.insert(memberships).values({ ...member, mainRole: 'owner', ...audit }),
      // Legacy, still written until the Contract step (ADR-0033 Expand).
      db.insert(legacyMembers).values({ ...member, ...audit }),
      db
        .insert(companyContacts)
        .values({ tenantId: company.id, topic: 'main', userId, createdAt: at }),
      companyCreationRequestRepo(env).create({
        userId,
        idempotencyKey: writes.idempotencyKey,
        bodyHash: writes.bodyHash,
        defaultLanguage: writes.defaultLanguage,
        tenantId: company.id,
        createdAt: at,
      }),
      // Cross-domain write to access's users (decided exception): only a first name, never a change.
      ...(writes.userName
        ? [
            db
              .update(users)
              .set({ name: writes.userName, updatedAt: at })
              .where(and(eq(users.id, userId), isNull(users.name))),
          ]
        : []),
    ])
    .catch(rethrowUniqueViolation)
}
