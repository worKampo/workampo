import { globalDb } from '@workampo/server/db/d1-global-db'
import { and, eq, isNull, type SQL, sql } from 'drizzle-orm'
import { requests } from '#server/db/schema/global-requests.d1'
import { platformSettings } from '#server/db/schema/global-settings.d1'
import { type AuditActor, rowExists } from '../../../_shared/_repo/audit-event.d1.repo'
import type { LimitRequestRow } from './limit-request.d1.repo'
import { type SettingTarget, settingEntry } from './setting-entry.d1.repo'

type Grant = {
  target: SettingTarget
  write: { value: number | null; by: AuditActor; at: string }
  when: SQL
}

const isForEveryone = ({ tenantId, userId }: SettingTarget) => tenantId === null && userId === null

// The requests a figure for `target` reaches: theirs or, with the one for everyone, those of whoever has none of their
// own.
function reachedBy(target: SettingTarget) {
  const { key, tenantId, userId } = target
  const own = and(
    eq(platformSettings.key, requests.subject),
    sql`${platformSettings.tenantId} IS ${requests.tenantId}`,
    sql`${platformSettings.userId} IS ${requests.userId}`,
  )
  const whose = isForEveryone(target)
    ? sql`NOT ${rowExists(platformSettings, own)}`
    : and(
        tenantId === null ? isNull(requests.tenantId) : eq(requests.tenantId, tenantId),
        userId === null ? isNull(requests.userId) : eq(requests.userId, userId),
      )

  return and(eq(requests.kind, 'limit'), eq(requests.subject, key), whose)
}

// Resolves who was waiting for more of a limit, for the `batch()` that changes it. A company's or a person's own figure
// answers them whatever it is. The one for everyone, only those it reaches who get all they asked for: nobody has looked
// at the others yet.
export function grantRequests(
  db: ReturnType<typeof globalDb>,
  { target, write: { value, by, at }, when }: Grant,
) {
  const isEnough =
    isForEveryone(target) && value !== null
      ? sql`CAST(${requests.asked} AS INTEGER) <= ${value}`
      : undefined

  return db
    .update(requests)
    .set({ status: 'granted', answeredAt: at, answeredBy: by.userId })
    .where(and(reachedBy(target), eq(requests.status, 'waiting'), isEnough, when))
}

// Forgets why a limit was left as it was, for the `batch()` that changes it: that was about the figure they had, and is
// not read again though the limit comes back to it. The reason stays in the history.
export function forgetAnswers(
  db: ReturnType<typeof globalDb>,
  { target, when }: Pick<Grant, 'target' | 'when'>,
) {
  return db
    .update(requests)
    .set({ answer: null })
    .where(and(reachedBy(target), eq(requests.status, 'declined'), when))
}

// Leaves the limit as it is, with its entry of the history in one `batch()`. False when somebody answered it before.
export async function declineRequest(
  env: { DB_GLOBAL: D1Database },
  {
    request,
    max,
    reason,
    by,
    at,
  }: { request: LimitRequestRow; max: number | null; reason: string; by: AuditActor; at: string },
): Promise<boolean> {
  const db = globalDb(env)
  const { id, key, tenantId, userId, asked, had } = request
  const isWaiting = and(eq(requests.id, id), eq(requests.status, 'waiting'))
  const [, declined] = await db.batch([
    settingEntry(db, {
      target: { key, tenantId, userId },
      write: { step: { kind: 'kept', asked, max }, reason, by, at },
      when: rowExists(requests, isWaiting),
    }),
    db
      .update(requests)
      .set({
        status: 'declined',
        answer: reason,
        // The answer is about the limit they have now.
        had: String(max ?? had),
        answeredAt: at,
        answeredBy: by.userId,
      })
      .where(isWaiting),
  ])

  return declined.meta.changes > 0
}
