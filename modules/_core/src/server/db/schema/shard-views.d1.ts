import { primaryKey, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'

// What a person keeps of the tables of a company. By member, not by user, as `core_member_access`: whoever leaves loses
// it with their member row, and a re-invited member starts with none.

// A view of a table the person saved, with its name and all that the table's controls set.
export const views = sqliteTable(
  'core_view',
  {
    id: text().primaryKey(),
    tenantId: text().notNull(),
    memberId: text().notNull(),
    // The domain's `VIEW_TABLES`.
    tableKey: text().notNull(),
    name: text().notNull(),
    // The name as two views compare it (the domain's `nameKey`).
    nameKey: text().notNull(),
    // JSON of the domain's `viewStateSchema`.
    state: text().notNull(),
    // The Idempotency-Key it was saved with and the SHA-256 hex of that request.
    idempotencyKey: text().notNull(),
    bodyHash: text().notNull(),
    createdAt: text().notNull(),
    updatedAt: text().notNull(),
  },
  (table) => [
    uniqueIndex('uq_core_view__tenant_id_member_id_table_key_name_key').on(
      table.tenantId,
      table.memberId,
      table.tableKey,
      table.nameKey,
    ),
    uniqueIndex('uq_core_view__tenant_id_idempotency_key').on(table.tenantId, table.idempotencyKey),
  ],
)

// The view of each table the person used last: saved or predefined, whose ids live in the screen's code, so it is not
// a mark on `core_view`.
export const lastViews = sqliteTable(
  'core_view_last',
  {
    tenantId: text().notNull(),
    memberId: text().notNull(),
    tableKey: text().notNull(),
    // The id of a `core_view` row or of a predefined view: no foreign key.
    viewKey: text().notNull(),
    createdAt: text().notNull(),
    updatedAt: text().notNull(),
  },
  (table) => [primaryKey({ columns: [table.tenantId, table.memberId, table.tableKey] })],
)
