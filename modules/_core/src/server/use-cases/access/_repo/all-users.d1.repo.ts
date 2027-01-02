import type { ListQuery } from '@workampo/protocol/list-query'
import { foldedColumn, foldedText } from '@workampo/server/db/d1-fold-sql'
import { globalDb } from '@workampo/server/db/d1-global-db'
import { listOrderBy, listSearch } from '@workampo/server/db/d1-list-sql'
import { and, count, eq, inArray, ne, or, sql } from 'drizzle-orm'
import { NONE } from '#domain/access/all-users-list'
import { companies, users } from '#server/db/schema/global.d1'
import { memberships } from '#server/db/schema/global-memberships.d1'

const language = sql<string>`coalesce(${users.language}, ${sql.raw(`'${NONE}'`)})`
// Asks for a higher limit of their own, and nobody has answered yet.
const asksMore = sql`EXISTS (SELECT 1 FROM core_request r WHERE r.user_id = core_user.id AND r.kind = 'limit' AND r.status = 'waiting')`

// Every account with its companies, for worKampo's team only: nothing here is tied to one company, so no route of the
// app may use it. Only DB_GLOBAL is read (ADR-0095): the role is its copy. Who is leaving a company is no longer in it.
export function allUsersRepo(env: { DB_GLOBAL: D1Database }) {
  const db = globalDb(env)

  return {
    find: (idOrAltKey: string) =>
      db
        .select({
          id: users.id,
          altKey: users.altKey,
          name: users.name,
          email: users.email,
          language: users.language,
          createdAt: users.createdAt,
        })
        .from(users)
        .where(or(eq(users.id, idOrAltKey), eq(users.altKey, idOrAltKey)))
        .get(),

    companiesOf: (userId: string) =>
      db
        .select({
          id: companies.id,
          altKey: companies.altKey,
          name: companies.name,
          roleKey: memberships.mainRole,
          status: memberships.status,
        })
        .from(memberships)
        .innerJoin(companies, eq(companies.id, memberships.tenantId))
        .where(and(eq(memberships.userId, userId), ne(memberships.status, 'leaving')))
        .orderBy(foldedColumn(companies.name), companies.id),

    page: async (query: ListQuery) => {
      // Its name folded once, in a query of its own: D1 limits how deep an expression goes.
      const joined = db
        .select({
          userId: sql<string>`${memberships.userId}`.as('joined_user_id'),
          companyId: sql<string>`${companies.id}`.as('joined_company_id'),
          name: sql<string>`${companies.name}`.as('joined_name'),
          folded: foldedColumn(companies.name).as('joined_folded'),
          roleKey: sql<string | null>`${memberships.mainRole}`.as('joined_role'),
        })
        .from(memberships)
        .innerJoin(companies, eq(companies.id, memberships.tenantId))
        .where(ne(memberships.status, 'leaving'))
        .as('joined')
      // The companies of each person by name: the first is the one the list shows.
      const held = db.$with('held').as(
        db
          .select({
            userId: sql<string>`${joined.userId}`.as('held_user_id'),
            name: sql<string>`${joined.name}`.as('held_name'),
            folded: sql<string>`${joined.folded}`.as('held_folded'),
            roleKey: sql<string | null>`${joined.roleKey}`.as('held_role'),
            place:
              sql<number>`row_number() OVER (PARTITION BY ${joined.userId} ORDER BY ${joined.folded}, ${joined.companyId})`.as(
                'held_place',
              ),
            total: sql<number>`count(*) OVER (PARTITION BY ${joined.userId})`.as('held_total'),
          })
          .from(joined),
      )
      const first = and(eq(held.userId, users.id), eq(held.place, 1))
      const some = sql<string>`CASE WHEN ${held.userId} IS NULL THEN ${sql.raw(`'${NONE}'`)} ELSE 'some' END`
      const {
        company: companyIds = [],
        companies: having = [],
        language: languages = [],
        asks = [],
      } = query.filters
      // As one value: D1 binds at most 100, and the address may bring more.
      const inCompanies = sql`${users.id} IN (SELECT m.user_id FROM core_user_membership m WHERE m.status <> 'leaving' AND m.tenant_id IN (SELECT value FROM json_each(${JSON.stringify(companyIds)})))`
      const q = foldedText(query.q)
      const asked = and(
        companyIds.length > 0 ? inCompanies : undefined,
        having.length > 0 ? inArray(some, having) : undefined,
        languages.length > 0 ? inArray(language, languages) : undefined,
        asks.length > 0 ? asksMore : undefined,
        // Apart, not one text: D1 limits how deep an expression goes, and only the names have accents.
        or(listSearch(foldedColumn(users.name), q), listSearch(users.email, q)),
      )
      const [rows, [counted], bySome, byLanguage, inCompany, [asking]] = await db.batch([
        db
          .with(held)
          .select({
            id: users.id,
            altKey: users.altKey,
            name: users.name,
            email: users.email,
            // D1 reads the rows of a batch by the name of each column, so none may repeat.
            companyName: held.name,
            companyRole: held.roleKey,
            companies: held.total,
            asksMore: asksMore.mapWith(Boolean).as('asks_more'),
          })
          .from(users)
          .leftJoin(held, first)
          .where(asked)
          .orderBy(
            ...listOrderBy(query.sort, {
              columns: {
                name: {
                  column: foldedColumn(sql`coalesce(nullif(${users.name}, ''), ${users.email})`),
                },
                company: { column: sql`${held.folded}` },
              },
              id: users.id,
            }),
          )
          .limit(query.pageSize)
          .offset((query.page - 1) * query.pageSize),
        db.with(held).select({ total: count() }).from(users).leftJoin(held, first).where(asked),
        db
          .with(held)
          .select({ value: some.as('value'), count: count() })
          .from(users)
          .leftJoin(held, first)
          .groupBy(some),
        db
          .select({ value: language.as('value'), count: count() })
          .from(users)
          .groupBy(language),
        db
          .select({ value: companies.id, name: companies.name, count: count() })
          .from(memberships)
          .innerJoin(companies, eq(companies.id, memberships.tenantId))
          .where(ne(memberships.status, 'leaving'))
          .groupBy(companies.id)
          .orderBy(foldedColumn(companies.name), companies.id),
        db.select({ count: count() }).from(users).where(asksMore),
      ])

      return {
        rows,
        total: counted?.total ?? 0,
        bySome,
        byLanguage,
        inCompany,
        askingMore: asking?.count ?? 0,
      }
    },
  }
}
