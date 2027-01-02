import { newId } from '@workampo/server/crypto/uuid'
import { globalDb } from '@workampo/server/db/d1-global-db'
import { rethrowUniqueViolation } from '@workampo/server/db/unique-violation-error'
import { and, eq, isNull, type SQL, sql } from 'drizzle-orm'
import {
  SETTING_ACTIONS,
  type SettingStep,
  stepChanges,
} from '#domain/companies/platform-settings/setting-history/setting-history'
import { staffAuditEvents, supportAuditEvents } from '#server/db/schema/global-audit.d1'
import { platformSettings } from '#server/db/schema/global-settings.d1'
import { type AuditActor, rowExists, selectRow } from '../../../_shared/_repo/audit-event.d1.repo'

// For whom a setting is: neither, everyone; one of them, that company or person; both, that person in that company.
export type SettingTarget = { key: string; tenantId: string | null; userId: string | null }

// A setting as it was read: it is only written while it is still so.
export type SettingRow = SettingTarget & { id: string; value: string | null; updatedAt: string }

type Write = { step: SettingStep; reason: string; by: AuditActor; at: string }
type ValueWrite = Write & { value: number | null }

const ROW = {
  id: platformSettings.id,
  key: platformSettings.key,
  tenantId: platformSettings.tenantId,
  userId: platformSettings.userId,
  value: platformSettings.value,
  updatedAt: platformSettings.updatedAt,
}

const stored = (figure: number | null) => (figure === null ? null : String(figure))

// Writes a setting with its entry of the history in one `batch()`, both or neither.
export function settingChangeRepo(env: { DB_GLOBAL: D1Database }) {
  const db = globalDb(env)

  return {
    // Whether there is such a company, such a person, or that person in that company. Who is leaving no longer is.
    targetExists: async ({ tenantId, userId }: Omit<SettingTarget, 'key'>) => {
      const company = sql`EXISTS (SELECT 1 FROM core_company WHERE id = ${tenantId})`
      const person = sql`EXISTS (SELECT 1 FROM core_user WHERE id = ${userId})`
      const member = sql`EXISTS (SELECT 1 FROM core_user_membership WHERE tenant_id = ${tenantId} AND user_id = ${userId} AND status <> 'leaving')`
      const one = userId === null ? company : person
      const found = await db.get<{ found: number }>(
        sql`SELECT ${tenantId !== null && userId !== null ? member : one} AS found`,
      )

      return found?.found === 1
    },

    // As it is stored, by its id.
    stored: (id: string): Promise<SettingRow | undefined> =>
      db.select(ROW).from(platformSettings).where(eq(platformSettings.id, id)).get(),

    // The one for everyone, if somebody changed it.
    storedGeneral: (key: string): Promise<SettingRow | undefined> =>
      db
        .select(ROW)
        .from(platformSettings)
        .where(
          and(
            eq(platformSettings.key, key),
            isNull(platformSettings.tenantId),
            isNull(platformSettings.userId),
          ),
        )
        .get(),

    // Throws UniqueViolationError when there is already one for the same, or with the same id.
    add: async ({ id, ...target }: SettingTarget & { id: string }, write: ValueWrite) => {
      const { at, by, value } = write
      await db
        .batch([
          entry(db, { target, write, when: sql`1` }),
          db.insert(platformSettings).values({
            ...target,
            id,
            value: stored(value),
            createdAt: at,
            updatedAt: at,
            updatedBy: by.userId,
          }),
        ])
        .catch(rethrowUniqueViolation)
    },

    // False when it is no longer as it was read: then nothing is written.
    change: async (row: SettingRow, write: ValueWrite): Promise<boolean> => {
      const { at, by, value } = write
      const [, changed] = await db.batch([
        entry(db, { target: row, write, when: rowExists(platformSettings, asRead(row)) }),
        db
          .update(platformSettings)
          .set({ value: stored(value), updatedAt: at, updatedBy: by.userId })
          .where(asRead(row)),
      ])

      return changed.meta.changes > 0
    },

    // The same.
    remove: async (row: SettingRow, write: Write): Promise<boolean> => {
      const [, removed] = await db.batch([
        entry(db, { target: row, write, when: rowExists(platformSettings, asRead(row)) }),
        db.delete(platformSettings).where(asRead(row)),
      ])

      return removed.meta.changes > 0
    },
  }
}

const asRead = ({ id, value, updatedAt }: SettingRow) =>
  and(
    eq(platformSettings.id, id),
    eq(platformSettings.updatedAt, updatedAt),
    sql`${platformSettings.value} IS ${value}`,
  )

type Entry = { target: SettingTarget; write: Write; when: SQL }

// What is done in a company goes with the rest support does there; what is about a person or everyone, apart.
function entry(db: ReturnType<typeof globalDb>, { target, write, when }: Entry) {
  const { key, tenantId, userId } = target
  const { step, reason, by, at } = write
  const common = {
    id: newId(),
    actorId: by.userId,
    action: SETTING_ACTIONS[step.kind],
    changes: JSON.stringify(stepChanges(key, step)),
    reason,
    requestId: by.requestId,
    createdAt: at,
  }
  if (tenantId === null) {
    const row = selectRow(staffAuditEvents, {
      ...common,
      targetType: userId === null ? 'setting' : 'user',
      targetId: userId ?? key,
    })

    return db.insert(staffAuditEvents).select(sql`${row} WHERE ${when}`)
  }
  const row = selectRow(supportAuditEvents, {
    ...common,
    tenantId,
    targetType: userId === null ? 'company' : 'member',
    targetId: userId ?? tenantId,
    consequences: '[]',
  })

  return db.insert(supportAuditEvents).select(sql`${row} WHERE ${when}`)
}
