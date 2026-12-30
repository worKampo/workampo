import { sql } from 'drizzle-orm'
import {
  check,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core'

export const users = sqliteTable(
  'core_user',
  {
    id: text().primaryKey(),
    // Lowercase and verified by the identity provider.
    email: text().notNull(),
    // Null until the user gives one.
    name: text(),
    // Null until the user picks one; the company default applies meanwhile.
    language: text({ enum: ['en', 'es', 'ca'] }),
    // The person's code ('BKR-4827'): random, never changes. Null until backfilled; unique on generation.
    altKey: text(),
    // R2 key of the avatar; null until one is uploaded.
    avatarKey: text(),
    createdAt: text().notNull(),
    updatedAt: text().notNull(),
  },
  (table) => [
    uniqueIndex('uq_core_user__email').on(table.email),
    index('idx_core_user__alt_key').on(table.altKey),
  ],
)

export const identities = sqliteTable(
  'core_user_identity',
  {
    provider: text({ enum: ['workos'] }).notNull(),
    // The user's id at the provider.
    subject: text().notNull(),
    userId: text()
      .notNull()
      .references(() => users.id),
    createdAt: text().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.provider, table.subject] }),
    index('idx_core_user_identity__user_id').on(table.userId),
    check('identities_provider', sql`${table.provider} IN ('workos')`),
  ],
)

export const sessions = sqliteTable(
  'core_user_session',
  {
    id: text().primaryKey(),
    userId: text()
      .notNull()
      .references(() => users.id),
    // SHA-256 hex of the cookie token: a copy of the database holds no usable session.
    tokenHash: text().notNull(),
    createdAt: text().notNull(),
    expiresAt: text().notNull(),
    revokedAt: text(),
  },
  (table) => [
    uniqueIndex('uq_core_user_session__token_hash').on(table.tokenHash),
    index('idx_core_user_session__user_id').on(table.userId),
  ],
)

export const rateLimitCounters = sqliteTable(
  'core_rate_limit_counters',
  {
    // '<purpose>:<subject kind>:<sha256 hex>'
    key: text().notNull(),
    windowStartedAt: text().notNull(),
    count: integer().notNull(),
    expiresAt: text().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.key, table.windowStartedAt] }),
    index('idx_core_rate_limit_counters__expires_at').on(table.expiresAt),
  ],
)

// Where each company's data lives. Never credentials: the binding is resolved from the Worker's env.
export const shards = sqliteTable(
  'core_shards',
  {
    id: text().primaryKey(),
    engine: text({ enum: ['d1'] }).notNull(),
    bindingName: text().notNull(),
    createdAt: text().notNull(),
  },
  (table) => [
    uniqueIndex('uq_core_shards__binding_name').on(table.bindingName),
    check('shards_engine', sql`${table.engine} IN ('d1')`),
  ],
)

export const companies = sqliteTable(
  'core_companies',
  {
    id: text().primaryKey(),
    // A 'deleting' company keeps its slug taken until the purge removes the row.
    slug: text().notNull(),
    name: text().notNull(),
    shardId: text()
      .notNull()
      .references(() => shards.id),
    status: text({ enum: ['active', 'trialing', 'deleting'] }).notNull(),
    // The company's code ('BKR-4827'): random, never changes. Null until backfilled; unique on generation.
    altKey: text(),
    // R2 key of the logo; null until one is uploaded.
    logoKey: text(),
    createdAt: text().notNull(),
    updatedAt: text().notNull(),
    updatedBy: text().notNull(),
  },
  (table) => [
    uniqueIndex('uq_core_companies__slug').on(table.slug),
    index('idx_core_companies__shard_id').on(table.shardId),
    index('idx_core_companies__alt_key').on(table.altKey),
    check('companies_status', sql`${table.status} IN ('active', 'trialing', 'deleting')`),
  ],
)

export const companyContacts = sqliteTable(
  'core_company_contacts',
  {
    tenantId: text()
      .notNull()
      .references(() => companies.id),
    topic: text({ enum: ['main'] }).notNull(),
    userId: text()
      .notNull()
      .references(() => users.id),
    createdAt: text().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.topic, table.userId] }),
    index('idx_core_company_contacts__user_id').on(table.userId),
    check('company_contacts_topic', sql`${table.topic} IN ('main')`),
  ],
)

// Not `idempotency_keys`: that name belongs to the shard.
export const companyCreationRequests = sqliteTable(
  'core_company_creation_requests',
  {
    userId: text()
      .notNull()
      .references(() => users.id),
    idempotencyKey: text().notNull(),
    // SHA-256 hex of the normalized body: the same key with another body is a conflict.
    bodyHash: text().notNull(),
    // The form's default language, so a lost shard part can be completed without the request (#161).
    // Null on requests made before it was kept.
    defaultLanguage: text({ enum: ['en', 'es', 'ca'] }),
    tenantId: text()
      .notNull()
      .references(() => companies.id),
    createdAt: text().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.idempotencyKey] }),
    index('idx_core_company_creation_requests__tenant_id').on(table.tenantId),
  ],
)

// The messages a queue gave up on, kept for the daily reconcile: Free retains a dead-letter queue's
// messages one day (ADR-0096). The body is the message's JSON, never logged.
export const deadLetters = sqliteTable(
  'core_dead_letters',
  {
    id: text().primaryKey(),
    queue: text().notNull(),
    body: text().notNull(),
    attempts: integer().notNull(),
    createdAt: text().notNull(),
  },
  (table) => [index('idx_core_dead_letters__created_at').on(table.createdAt)],
)
