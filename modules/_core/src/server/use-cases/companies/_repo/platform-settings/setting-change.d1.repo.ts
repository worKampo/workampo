import { globalDb } from '@workampo/server/db/d1-global-db'
import { rethrowUniqueViolation } from '@workampo/server/db/unique-violation-error'
import { and, eq, isNull, sql } from 'drizzle-orm'
import { platformSettings } from '#server/db/schema/global-settings.d1'
import { rowExists } from '../../../_shared/_repo/audit-event.d1.repo'
import { isVersion, nextVersion } from '../../../_shared/_repo/row-version.d1.repo'
import { forgetAnswers, grantRequests } from './request-answer.d1.repo'
import { type SettingTarget, type SettingWrite, settingEntry } from './setting-entry.d1.repo'

// A general setting nobody has changed has no row, and is read at the version a row is born with.
export const UNCHANGED_VERSION = 1

// A setting as it was read: it is only written while it is still so.
export type SettingRow = SettingTarget & { id: string; value: string | null; version: number }

type ValueWrite = SettingWrite & { value: number | null }

const ROW = {
  id: platformSettings.id,
  key: platformSettings.key,
  tenantId: platformSettings.tenantId,
  userId: platformSettings.userId,
  value: platformSettings.value,
  version: platformSettings.version,
}

const stored = (figure: number | null) => (figure === null ? null : String(figure))

// Writes a setting with its entry of the history in one `batch()`, both or neither. A figure also answers who was waiting
// for more, and any change forgets why it was left as it was before.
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

    // Throws UniqueViolationError when there is already one for the same, or with the same id. The row of a general one
    // is already its first change, so it is born at the next version.
    add: async ({ id, ...target }: SettingTarget & { id: string }, write: ValueWrite) => {
      const { at, by, value } = write
      const isGeneral = target.tenantId === null && target.userId === null
      await db
        .batch([
          settingEntry(db, { target, write, when: sql`1` }),
          grantRequests(db, { target, write, when: sql`1` }),
          forgetAnswers(db, { target, when: sql`1` }),
          db.insert(platformSettings).values({
            ...target,
            id,
            value: stored(value),
            createdAt: at,
            updatedAt: at,
            updatedBy: by.userId,
            version: isGeneral ? UNCHANGED_VERSION + 1 : 1,
          }),
        ])
        .catch(rethrowUniqueViolation)
    },

    // False when it is no longer as it was read: then nothing is written.
    change: async (row: SettingRow, write: ValueWrite): Promise<boolean> => {
      const { at, by, value } = write
      const when = rowExists(platformSettings, asRead(row))
      const [, , , changed] = await db.batch([
        settingEntry(db, { target: row, write, when }),
        grantRequests(db, { target: row, write, when }),
        forgetAnswers(db, { target: row, when }),
        db
          .update(platformSettings)
          .set({
            value: stored(value),
            updatedAt: at,
            updatedBy: by.userId,
            version: nextVersion(platformSettings.version),
          })
          .where(asRead(row)),
      ])

      return changed.meta.changes > 0
    },

    // The same.
    remove: async (row: SettingRow, write: SettingWrite): Promise<boolean> => {
      const when = rowExists(platformSettings, asRead(row))
      const [, , removed] = await db.batch([
        settingEntry(db, { target: row, write, when }),
        forgetAnswers(db, { target: row, when }),
        db.delete(platformSettings).where(asRead(row)),
      ])

      return removed.meta.changes > 0
    },
  }
}

const asRead = ({ id, version }: SettingRow) =>
  and(eq(platformSettings.id, id), isVersion(platformSettings.version, version))
