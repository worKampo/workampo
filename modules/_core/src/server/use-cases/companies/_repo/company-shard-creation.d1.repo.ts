import { sql } from 'drizzle-orm'
import { coreModule } from '#module'
import { assignments, type companyProfiles, members } from '#server/db/schema/shard.d1'
import { writeWithHistory } from '../../_shared/_repo/audit-event.d1.repo'
import { shardClient } from '../../_shared/_repo/shard.d1.repo'
import { companyProfileRepo } from './company-profile.d1.repo'
import { unitRepo } from './unit.d1.repo'

type Env = { DB_GLOBAL: D1Database }

// What one creation writes in the company's shard; the DB_GLOBAL part is company-creation.d1.repo.ts.
export type ShardCreation = {
  shardId: string
  tenantId: string
  // The company's name, copied to its root unit (ADR-0095 point 13).
  name: string
  // The same id as the index row in DB_GLOBAL.
  memberId: string
  assignmentId: string
  defaultLanguage: (typeof companyProfiles.$inferInsert)['defaultLanguage']
  userId: string
  // The request that writes it, for the history.
  requestId: string
  // The copy of the person, as core_users had it at `copiedAt` (its updated_at).
  person: {
    name: string | null
    email: string
    avatarKey: string | null
    altKey: string | null
    copiedAt: string
  }
  at: string
}

// Only a half-created company: the batch is atomic, so a root means all its rows, and a replay must not
// bring back rows removed since. Inserts ignore conflicts for two retries at once, and only the one that finds no
// root leaves its entries in the history: the company created and its owner.
export async function commitShardCreation(env: Env, writes: ShardCreation) {
  const { shardId, tenantId, memberId, userId, requestId, name, at } = writes
  const db = await shardClient(env, shardId)
  const units = await unitRepo(env, shardId)
  if (await units.hasRoot(tenantId)) return

  const entry = {
    tenantId,
    units: { direct: [tenantId], above: [] },
    when: sql`NOT EXISTS (SELECT 1 FROM core_units WHERE id = ${tenantId} AND parent_id IS NULL)`,
    by: { userId, requestId },
    at,
  }
  const change = [
    units.createRoot({ tenantId, name, at, by: userId }),
    db
      .insert(members)
      .values({
        id: memberId,
        tenantId,
        userId,
        status: 'active',
        ...writes.person,
        createdAt: at,
        updatedAt: at,
        updatedBy: userId,
      })
      .onConflictDoNothing(),
    db
      .insert(assignments)
      .values({
        id: writes.assignmentId,
        tenantId,
        memberId,
        roleKey: 'owner',
        unitId: tenantId,
        createdAt: at,
      })
      .onConflictDoNothing(),
    (await companyProfileRepo(env, shardId)).create({
      tenantId,
      defaultLanguage: writes.defaultLanguage,
      createdAt: at,
      updatedAt: at,
      updatedBy: userId,
    }),
  ] as const
  await writeWithHistory(db, {
    change,
    entries: [
      {
        ...entry,
        event: coreModule.auditEvents['core.company.created'],
        targetId: tenantId,
        changes: [{ field: 'name', type: 'text', before: null, after: name }],
        consequences: [],
      },
      {
        ...entry,
        event: coreModule.auditEvents['core.members.owner_assigned'],
        targetId: userId,
        changes: [{ field: 'owner', type: 'person', before: null, after: userId }],
        consequences: [{ userId, effect: 'gains', roleKey: 'owner' }],
      },
    ],
  })
}
