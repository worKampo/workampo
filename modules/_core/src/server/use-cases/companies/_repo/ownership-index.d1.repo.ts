import { globalDb } from '@workampo/server/db/d1-global-db'
import { and, eq, lt, lte, ne, sql } from 'drizzle-orm'
import { companyContacts } from '#server/db/schema/global.d1'
import { memberships } from '#server/db/schema/global-memberships.d1'
import { selectRow } from '../../_shared/_repo/audit-event.d1.repo'

const TOPIC = 'main'

type MainContact = { tenantId: string; userId: string; at: string }

type Passed = { tenantId: string; from: string; to: string; at: string; by: string }

// What makes a person the only main contact of their company, for the batch of whoever writes it. `at` is when the
// shard said they own it: a contact written later comes from a newer owner, and is left alone.
export const mainContactWrites = (
  db: ReturnType<typeof globalDb>,
  { tenantId, userId, at }: MainContact,
) =>
  [
    db
      .delete(companyContacts)
      .where(
        and(
          eq(companyContacts.tenantId, tenantId),
          eq(companyContacts.topic, TOPIC),
          ne(companyContacts.userId, userId),
          lte(companyContacts.createdAt, at),
        ),
      ),
    db
      .insert(companyContacts)
      .select(
        sql`${selectRow(companyContacts, { tenantId, topic: TOPIC, userId, createdAt: at })} WHERE NOT EXISTS (SELECT 1 FROM core_company_contact c WHERE c.tenant_id = ${tenantId} AND c.topic = ${TOPIC} AND c.user_id <> ${userId})`,
      )
      .onConflictDoUpdate({
        target: [companyContacts.tenantId, companyContacts.topic, companyContacts.userId],
        set: { createdAt: at },
        setWhere: lt(companyContacts.createdAt, at),
      }),
  ] as const

// What DB_GLOBAL keeps of the ownership of a company, which its shard decides.
export function ownershipIndexRepo(env: { DB_GLOBAL: D1Database }) {
  const db = globalDb(env)

  const setMainRole = ({
    userId,
    mainRole,
    tenantId,
    at,
    by,
  }: Pick<Passed, 'tenantId' | 'at' | 'by'> & { userId: string; mainRole: 'owner' | 'admin' }) =>
    db
      .update(memberships)
      .set({ mainRole, updatedAt: at, updatedBy: by })
      .where(
        and(
          eq(memberships.tenantId, tenantId),
          eq(memberships.userId, userId),
          // Its date is the cleanup's (#594).
          ne(memberships.status, 'leaving'),
          // A later transfer already wrote it.
          lte(memberships.updatedAt, at),
        ),
      )

  return {
    // The main contact and the main roles follow an ownership that already passed, all in one operation. One that
    // arrives after a later transfer changes nothing of it.
    follow: async ({ from, to, ...passed }: Passed) => {
      await db.batch([
        ...mainContactWrites(db, { ...passed, userId: to }),
        setMainRole({ ...passed, userId: from, mainRole: 'admin' }),
        setMainRole({ ...passed, userId: to, mainRole: 'owner' }),
      ])
    },
  }
}
