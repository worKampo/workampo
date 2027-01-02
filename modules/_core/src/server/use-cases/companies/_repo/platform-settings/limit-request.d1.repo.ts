import { globalDb } from '@workampo/server/db/d1-global-db'
import { rethrowUniqueViolation } from '@workampo/server/db/unique-violation-error'
import { and, desc, eq, type SQL, sql } from 'drizzle-orm'
import { companies, users } from '#server/db/schema/global.d1'
import { requests } from '#server/db/schema/global-requests.d1'

// Whom a request is for: a company or a person.
export type RequestOwner = { tenantId: string; userId: null } | { tenantId: null; userId: string }

const ROW = {
  id: requests.id,
  key: requests.subject,
  tenantId: requests.tenantId,
  userId: requests.userId,
  requestedBy: requests.requestedBy,
  // None once their account is gone.
  requesterName: users.name,
  asked: requests.asked,
  had: requests.had,
  purpose: requests.purpose,
  status: requests.status,
  answer: requests.answer,
  createdAt: requests.createdAt,
}

const ofOwner = ({ tenantId, userId }: RequestOwner): SQL =>
  tenantId === null ? eq(requests.userId, userId) : eq(requests.tenantId, tenantId)

const WAITING = and(eq(requests.kind, 'limit'), eq(requests.status, 'waiting'))

// How many ask, whatever each asks for, and the first of them.
const pendingOf = ([row]: {
  name: string
  key: string
  asked: string
  had: string
  total: number
}[]) => {
  if (!row) return { count: 0, first: null }
  const { total, asked, had, ...first } = row

  return { count: total, first: { ...first, asked: Number(asked), had: Number(had) } }
}

// The requests for a higher limit.
export function limitRequestRepo(env: { DB_GLOBAL: D1Database }) {
  const db = globalDb(env)
  const read = async (where: SQL | undefined) => {
    const row = await db
      .select(ROW)
      .from(requests)
      .leftJoin(users, eq(users.id, requests.requestedBy))
      .where(and(eq(requests.kind, 'limit'), where))
      .orderBy(desc(requests.createdAt), desc(requests.id))
      .limit(1)
      .get()

    return row && { ...row, asked: Number(row.asked), had: Number(row.had) }
  }

  return {
    byId: (id: string) => read(eq(requests.id, id)),

    // The last one they made about that limit.
    latest: ({ key, owner }: { key: string; owner: RequestOwner }) =>
      read(and(ofOwner(owner), eq(requests.subject, key))),

    // Theirs without an answer, for the team: who asked by their name or, without one, their email.
    waiting: async (owner: RequestOwner) => {
      const rows = await db
        .select({
          id: requests.id,
          key: requests.subject,
          asked: requests.asked,
          purpose: requests.purpose,
          at: requests.createdAt,
          by: sql<string | null>`coalesce(nullif(${users.name}, ''), ${users.email})`.as('by_name'),
        })
        .from(requests)
        .leftJoin(users, eq(users.id, requests.requestedBy))
        .where(and(WAITING, ofOwner(owner)))

      return rows.map((row) => ({ ...row, asked: Number(row.asked) }))
    },

    // All those without an answer, for the team: how many companies and people, and who has waited longest.
    pending: async () => {
      const what = { key: requests.subject, asked: requests.asked, had: requests.had }
      const [ofCompanies, ofPeople] = await db.batch([
        db
          .select({
            ...what,
            name: companies.name,
            total:
              sql<number>`(SELECT count(DISTINCT w.tenant_id) FROM core_request w WHERE w.kind = 'limit' AND w.status = 'waiting')`.as(
                'total',
              ),
          })
          .from(requests)
          .innerJoin(companies, eq(companies.id, requests.tenantId))
          .where(WAITING)
          .orderBy(requests.createdAt, requests.id)
          .limit(1),
        db
          .select({
            ...what,
            name: sql<string>`coalesce(nullif(${users.name}, ''), ${users.email})`.as('by_name'),
            total:
              sql<number>`(SELECT count(DISTINCT w.user_id) FROM core_request w WHERE w.kind = 'limit' AND w.status = 'waiting')`.as(
                'total',
              ),
          })
          .from(requests)
          .innerJoin(users, eq(users.id, requests.userId))
          .where(WAITING)
          .orderBy(requests.createdAt, requests.id)
          .limit(1),
      ])

      return { companies: pendingOf(ofCompanies), people: pendingOf(ofPeople) }
    },

    // Throws UniqueViolationError when one is already waiting, or with the same id.
    add: async (request: {
      id: string
      key: string
      owner: RequestOwner
      requestedBy: string
      asked: number
      had: number
      purpose: string | null
      at: string
    }) => {
      const { id, key, owner, requestedBy, asked, had, purpose, at } = request
      await db
        .insert(requests)
        .values({
          id,
          kind: 'limit',
          subject: key,
          ...owner,
          requestedBy,
          asked: String(asked),
          had: String(had),
          purpose,
          status: 'waiting',
          createdAt: at,
        })
        .catch(rethrowUniqueViolation)
    },
  }
}

export type LimitRequestRow = NonNullable<
  Awaited<ReturnType<ReturnType<typeof limitRequestRepo>['byId']>>
>
