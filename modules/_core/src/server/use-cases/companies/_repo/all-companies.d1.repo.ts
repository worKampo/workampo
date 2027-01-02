import type { ListQuery } from '@workampo/protocol/list-query'
import { foldedColumn, foldedText } from '@workampo/server/db/d1-fold-sql'
import { globalDb } from '@workampo/server/db/d1-global-db'
import { listOrderBy, listSearch } from '@workampo/server/db/d1-list-sql'
import { and, count, eq, gte, inArray, or, sql } from 'drizzle-orm'
import { COMPANY_STATES, type CompanyState } from '#domain/companies/all-companies-list'
import { companies, users } from '#server/db/schema/global.d1'

const state = sql<CompanyState>`CASE core_company.status WHEN 'deleting' THEN 'deleting' ELSE 'active' END`
// Who is leaving no longer counts, as in the company's own Equipo.
const people = sql<number>`(SELECT count(*) FROM core_user_membership m WHERE m.tenant_id = core_company.id AND m.status <> 'leaving')`
const size = sql<string>`CASE WHEN ${people} > 1 THEN 'team' ELSE 'alone' END`
const ownerId = sql`(SELECT m.user_id FROM core_user_membership m WHERE m.tenant_id = core_company.id AND m.main_role = 'owner' AND m.status <> 'leaving' LIMIT 1)`
// Asks for a higher limit, and nobody has answered yet.
const asksMore = sql`EXISTS (SELECT 1 FROM core_request r WHERE r.tenant_id = core_company.id AND r.kind = 'limit' AND r.status = 'waiting')`

// Every company, for worKampo's team only: nothing here is tied to one company, so no route of the app may use it.
// Only DB_GLOBAL is read (ADR-0095): the owner and the number of people are its copies.
export function allCompaniesRepo(env: { DB_GLOBAL: D1Database }) {
  const db = globalDb(env)

  return {
    find: (idOrAltKey: string) =>
      db
        .select({
          id: companies.id,
          altKey: companies.altKey,
          name: companies.name,
          slug: companies.slug,
          shardId: companies.shardId,
          state: state.as('company_state'),
          createdAt: companies.createdAt,
        })
        .from(companies)
        .where(or(eq(companies.id, idOrAltKey), eq(companies.altKey, idOrAltKey)))
        .get(),

    page: async ({ query, newSince }: { query: ListQuery; newSince: string }) => {
      const isNew = gte(companies.createdAt, newSince)
      const { state: states = [], created = [], people: sizes = [], asks = [] } = query.filters
      const q = foldedText(query.q)
      const asked = and(
        states.length > 0 ? inArray(state, states) : undefined,
        created.length > 0 ? isNew : undefined,
        sizes.length > 0 ? inArray(size, sizes) : undefined,
        asks.length > 0 ? asksMore : undefined,
        // Apart, not one text: D1 limits how deep an expression goes, and only the names have accents.
        or(
          listSearch(foldedColumn(companies.name), q),
          listSearch(companies.slug, q),
          listSearch(users.email, q),
        ),
      )
      const [rows, [counted], byState, bySize, [fresh], [asking]] = await db.batch([
        db
          .select({
            id: companies.id,
            altKey: companies.altKey,
            name: companies.name,
            slug: companies.slug,
            state: state.as('company_state'),
            people: people.as('people'),
            asksMore: asksMore.mapWith(Boolean).as('asks_more'),
            createdAt: companies.createdAt,
            // D1 reads the rows of a batch by the name of each column, so none may repeat.
            ownerId: sql<string | null>`${users.id}`.as('owner_id'),
            ownerName: sql<string | null>`${users.name}`.as('owner_name'),
            ownerEmail: users.email,
          })
          .from(companies)
          .leftJoin(users, eq(users.id, ownerId))
          .where(asked)
          .orderBy(
            ...listOrderBy(query.sort, {
              columns: {
                name: { column: foldedColumn(companies.name) },
                owner: { column: users.email },
                state: { column: state, states: COMPANY_STATES },
                people: { column: people },
                created: { column: companies.createdAt },
              },
              id: companies.id,
            }),
          )
          .limit(query.pageSize)
          .offset((query.page - 1) * query.pageSize),
        db
          .select({ total: count() })
          .from(companies)
          .leftJoin(users, eq(users.id, ownerId))
          .where(asked),
        db
          .select({ value: state.as('value'), count: count() })
          .from(companies)
          .groupBy(state),
        db
          .select({ value: size.as('value'), count: count() })
          .from(companies)
          .groupBy(size),
        db.select({ count: count() }).from(companies).where(isNew),
        db.select({ count: count() }).from(companies).where(asksMore),
      ])

      return {
        rows,
        total: counted?.total ?? 0,
        byState,
        bySize,
        newCompanies: fresh?.count ?? 0,
        askingMore: asking?.count ?? 0,
      }
    },
  }
}
