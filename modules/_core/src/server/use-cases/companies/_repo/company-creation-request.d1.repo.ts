import { globalDb } from '@workampo/server/db/d1-global-db'
import { and, asc, eq, gt, inArray, lt } from 'drizzle-orm'
import { companies, companyCreationRequests } from '#server/db/schema/global.d1'
import { memberships } from '#server/db/schema/global-memberships.d1'

export function companyCreationRequestRepo(env: { DB_GLOBAL: D1Database }) {
  const db = globalDb(env)

  return {
    // A live company a request created, with what a retry needs to finish it in the shard.
    find: ({ userId, idempotencyKey }: { userId: string; idempotencyKey: string }) =>
      db
        .select({
          bodyHash: companyCreationRequests.bodyHash,
          tenantId: companies.id,
          slug: companies.slug,
          name: companies.name,
          shardId: companies.shardId,
          altKey: companies.altKey,
          memberId: memberships.id,
        })
        .from(companyCreationRequests)
        .innerJoin(companies, eq(companies.id, companyCreationRequests.tenantId))
        .innerJoin(
          memberships,
          and(
            eq(memberships.tenantId, companyCreationRequests.tenantId),
            eq(memberships.userId, companyCreationRequests.userId),
          ),
        )
        .where(
          and(
            eq(companyCreationRequests.userId, userId),
            eq(companyCreationRequests.idempotencyKey, idempotencyKey),
            inArray(companies.status, ['active', 'trialing']),
          ),
        )
        .get(),

    // The request that created this company for this user, whichever key it used.
    findByTenant: ({ userId, tenantId }: { userId: string; tenantId: string }) =>
      db
        .select({ defaultLanguage: companyCreationRequests.defaultLanguage })
        .from(companyCreationRequests)
        .where(
          and(
            eq(companyCreationRequests.userId, userId),
            eq(companyCreationRequests.tenantId, tenantId),
          ),
        )
        .get(),

    // Requests made before `before`, in pages by company id, with what the purge needs to judge them.
    listOlderThan: ({ before, after, limit }: { before: string; after: string; limit: number }) =>
      db
        .select({
          tenantId: companyCreationRequests.tenantId,
          shardId: companies.shardId,
          status: companies.status,
        })
        .from(companyCreationRequests)
        .innerJoin(companies, eq(companies.id, companyCreationRequests.tenantId))
        .where(
          and(
            lt(companyCreationRequests.createdAt, before),
            gt(companyCreationRequests.tenantId, after),
          ),
        )
        .orderBy(asc(companyCreationRequests.tenantId))
        .limit(limit),

    deleteOlderThan: ({ tenantIds, before }: { tenantIds: string[]; before: string }) =>
      db
        .delete(companyCreationRequests)
        .where(
          and(
            inArray(companyCreationRequests.tenantId, tenantIds),
            lt(companyCreationRequests.createdAt, before),
          ),
        ),

    create: (request: typeof companyCreationRequests.$inferInsert) =>
      db.insert(companyCreationRequests).values(request),
  }
}
