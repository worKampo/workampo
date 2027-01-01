import { sql } from 'drizzle-orm'
import {
  type AnySQLiteColumn,
  check,
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core'
import type { Country, TimeZone } from '#domain/companies/countries/countries'

// Company ids and member ids come from DB_GLOBAL: ids only, never a foreign key across databases.

export const units = sqliteTable(
  'core_unit',
  {
    // The root unit's id is the company id, so a retried creation finds the same row.
    id: text().primaryKey(),
    tenantId: text().notNull(),
    // Null only on the root.
    parentId: text().references((): AnySQLiteColumn => units.id),
    // The root's is a copy of the company's name, which DB_GLOBAL's core_company owns (ADR-0095).
    name: text(),
    kind: text().notNull(),
    // Ids from the root down to this unit, each followed by '/': a prefix filter returns the subtree.
    path: text().notNull(),
    attributes: text().notNull().default('{}'),
    isActive: integer({ mode: 'boolean' }).notNull(),
    createdAt: text().notNull(),
    updatedAt: text().notNull(),
    updatedBy: text().notNull(),
    // Only the root's, null elsewhere: a copy of the company's logo, and the `updated_at` of
    // DB_GLOBAL's core_company its name and logo copy.
    logoKey: text(),
    copiedAt: text(),
    // The unit's code ('BKR-4827'): random, never changes, unique in its company. Null on the root,
    // whose code is the company's. Its index is not unique, so the migration stays additive (ADR-0033):
    // the insert itself checks the code is free.
    altKey: text(),
    // The Idempotency-Key the unit was created with, unique in its company like the code, and the
    // SHA-256 hex of that request's body: a retry with the key and another body is a conflict. Null on
    // the root and on units created before the key was kept.
    idempotencyKey: text(),
    bodyHash: text(),
    // The name as siblings compare it (the domain's `nameKey`), so each write checks no sibling holds it.
    // Null on the root. Its index is not unique either, so the migration stays additive (ADR-0033): the
    // insert, the rename and the move check it themselves.
    nameKey: text(),
    // One more with each change of the unit, not when only its path is worked out again (ADR-0098).
    version: integer().notNull().default(1),
  },
  (table) => [
    uniqueIndex('uq_core_unit__tenant_id').on(table.tenantId).where(sql`${table.parentId} IS NULL`),
    index('idx_core_unit__tenant_id_path').on(table.tenantId, table.path),
    index('idx_core_unit__tenant_id_parent_id').on(table.tenantId, table.parentId),
    index('idx_core_unit__tenant_id_alt_key').on(table.tenantId, table.altKey),
    index('idx_core_unit__tenant_id_idempotency_key').on(table.tenantId, table.idempotencyKey),
    index('idx_core_unit__tenant_id_parent_id_name_key').on(
      table.tenantId,
      table.parentId,
      table.nameKey,
    ),
  ],
)

// The person inside the company. Status is the source; name, email, avatar and code copy
// DB_GLOBAL's `core_user` as of `copied_at` (its `updated_at` then).
export const members = sqliteTable(
  'core_member',
  {
    // The same id as the global `core_user_membership` row.
    id: text().primaryKey(),
    tenantId: text().notNull(),
    userId: text().notNull(),
    status: text({ enum: ['active', 'suspended', 'leaving'] }).notNull(),
    name: text(),
    email: text().notNull(),
    avatarKey: text(),
    altKey: text(),
    copiedAt: text().notNull(),
    createdAt: text().notNull(),
    updatedAt: text().notNull(),
    updatedBy: text().notNull(),
  },
  (table) => [
    uniqueIndex('uq_core_member__tenant_id_user_id').on(table.tenantId, table.userId),
    uniqueIndex('uq_core_member__tenant_id_alt_key').on(table.tenantId, table.altKey),
    index('idx_core_member__user_id').on(table.userId),
    check('core_member_status', sql`${table.status} IN ('active', 'suspended', 'leaving')`),
  ],
)

// By member, not by user: a re-invited member is a new member and inherits no role.
export const memberAccesses = sqliteTable(
  'core_member_access',
  {
    id: text().primaryKey(),
    tenantId: text().notNull(),
    memberId: text().notNull(),
    roleKey: text({ enum: ['owner', 'admin', 'member', 'viewer'] }).notNull(),
    unitId: text()
      .notNull()
      .references(() => units.id),
    createdAt: text().notNull(),
  },
  (table) => [
    // One access per person and unit (decision 2 of #74); also the index of a member's accesses.
    uniqueIndex('uq_core_member_access__tenant_id_member_id_unit_id').on(
      table.tenantId,
      table.memberId,
      table.unitId,
    ),
    index('idx_core_member_access__tenant_id_unit_id').on(table.tenantId, table.unitId),
    check(
      'core_member_access_role_key',
      sql`${table.roleKey} IN ('owner', 'admin', 'member', 'viewer')`,
    ),
  ],
)

export const companyProfiles = sqliteTable(
  'core_company_config',
  {
    tenantId: text().primaryKey(),
    defaultLanguage: text({ enum: ['en', 'es', 'ca'] }).notNull(),
    createdAt: text().notNull(),
    updatedAt: text().notNull(),
    updatedBy: text().notNull(),
    // Where every company starts, also those created before these columns. With no CHECK: adding one rebuilds the
    // table, and the countries with their zones are listed only in the domain's `countries.ts`, which the API checks.
    country: text().$type<Country>().notNull().default('ES'),
    timeZone: text().$type<TimeZone>().notNull().default('Europe/Madrid'),
    // One more with each change of the row, apart from that of the company's name.
    version: integer().notNull().default(1),
  },
  (table) => [
    check(
      'core_company_config_default_language',
      sql`${table.defaultLanguage} IN ('en', 'es', 'ca')`,
    ),
  ],
)
