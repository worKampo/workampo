import { sql } from 'drizzle-orm'
import { check, index, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { units } from './shard.d1'

// Someone invited to the company, by their email. The row stays when the invitation is cancelled or accepted: the
// history names it, and an accepted one keeps who invited the member.
export const invitations = sqliteTable(
  'core_invitation',
  {
    id: text().primaryKey(),
    tenantId: text().notNull(),
    // Its code ('BKR-4827'), what an address of its record carries: random, never changes, unique in its company.
    altKey: text().notNull(),
    // As the domain's `normalizeEmail` leaves it.
    email: text().notNull(),
    // What its link carries, as it is, since the record offers to copy the link again. Replaced on renewing it, and
    // null once cancelled or accepted.
    token: text(),
    status: text({ enum: ['pending', 'accepted', 'cancelled'] }).notNull(),
    invitedByUserId: text().notNull(),
    // Who accepted it. No foreign key: the user lives in DB_GLOBAL.
    acceptedUserId: text(),
    expiresAt: text().notNull(),
    renewedAt: text(),
    // The Idempotency-Key it was created with and the SHA-256 hex of that request, the same in all the invitations
    // of one request.
    idempotencyKey: text().notNull(),
    bodyHash: text().notNull(),
    createdAt: text().notNull(),
    updatedAt: text().notNull(),
    updatedBy: text().notNull(),
  },
  (table) => [
    uniqueIndex('uq_core_invitation__tenant_id_alt_key').on(table.tenantId, table.altKey),
    // One open invitation per person and company, expired or not.
    uniqueIndex('uq_core_invitation__tenant_id_email_pending')
      .on(table.tenantId, table.email)
      .where(sql`${table.status} = 'pending'`),
    uniqueIndex('uq_core_invitation__token').on(table.token),
    index('idx_core_invitation__tenant_id_idempotency_key').on(
      table.tenantId,
      table.idempotencyKey,
    ),
    index('idx_core_invitation__tenant_id_accepted_user_id').on(
      table.tenantId,
      table.acceptedUserId,
    ),
    // How many people the company invited in the window of its limit.
    index('idx_core_invitation__tenant_id_created_at').on(table.tenantId, table.createdAt),
    check('core_invitation_status', sql`${table.status} IN ('pending', 'accepted', 'cancelled')`),
  ],
)

// The accesses the person will have when they accept, as `core_member_access` will hold them.
export const invitationAccesses = sqliteTable(
  'core_invitation_access',
  {
    id: text().primaryKey(),
    tenantId: text().notNull(),
    invitationId: text()
      .notNull()
      .references(() => invitations.id),
    // Never the owner's.
    roleKey: text({ enum: ['admin', 'member', 'viewer'] }).notNull(),
    unitId: text()
      .notNull()
      .references(() => units.id),
    createdAt: text().notNull(),
  },
  (table) => [
    uniqueIndex('uq_core_invitation_access__tenant_id_invitation_id_unit_id').on(
      table.tenantId,
      table.invitationId,
      table.unitId,
    ),
    index('idx_core_invitation_access__tenant_id_unit_id').on(table.tenantId, table.unitId),
    check(
      'core_invitation_access_role_key',
      sql`${table.roleKey} IN ('admin', 'member', 'viewer')`,
    ),
  ],
)
