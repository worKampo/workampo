import { newId } from '@workampo/server/crypto/uuid'
import type { globalDb } from '@workampo/server/db/d1-global-db'
import { type SQL, sql } from 'drizzle-orm'
import {
  SETTING_ACTIONS,
  type SettingStep,
  stepChanges,
} from '#domain/companies/platform-settings/setting-history/setting-history'
import { staffAuditEvents, supportAuditEvents } from '#server/db/schema/global-audit.d1'
import { type AuditActor, selectRow } from '../../../_shared/_repo/audit-event.d1.repo'

// For whom a setting is: neither, everyone; one of them, that company or person; both, that person in that company.
export type SettingTarget = { key: string; tenantId: string | null; userId: string | null }

export type SettingWrite = { step: SettingStep; reason: string; by: AuditActor; at: string }

type Entry = { target: SettingTarget; write: SettingWrite; when: SQL }

// The entry of the history of what the team does with a limit, for the `batch()` that does it. What is done in a company
// goes with the rest support does there; what is about a person or everyone, apart.
export function settingEntry(
  db: ReturnType<typeof globalDb>,
  { target: { key, tenantId, userId }, write: { step, reason, by, at }, when }: Entry,
) {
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
