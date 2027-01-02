import type { ListQuery } from '@workampo/protocol/list-query'
import { foldedColumn, foldedText } from '@workampo/server/db/d1-fold-sql'
import { globalDb } from '@workampo/server/db/d1-global-db'
import { listOrderBy, listSearch } from '@workampo/server/db/d1-list-sql'
import { and, type SQL, sql } from 'drizzle-orm'
import { UNCHANGED_VERSION } from './setting-change.d1.repo'

// A setting as the code declares it, in the order of the list.
export type DeclaredSetting = { key: string; start: number }

const CHANGE = sql`p.value, p.updated_at AS changed_at, p.updated_by AS changed_by, coalesce(p.version, ${sql.raw(String(UNCHANGED_VERSION))}) AS version`

// The general one of each, changed or not, and the exceptions. Null is no limit, so what nobody changed is told apart
// by its date.
const rowsOf = (settings: readonly DeclaredSetting[]) => {
  const declared = sql`(SELECT key AS place, json_extract(value, '$.key') AS key, json_extract(value, '$.start') AS start FROM json_each(${JSON.stringify(settings)}))`

  return sql`(SELECT d.key AS id, p.id AS row_id, d.key, d.place, d.start, NULL AS tenant_id, NULL AS user_id, ${CHANGE}
      FROM ${declared} d LEFT JOIN core_platform_setting p ON p.key = d.key AND p.tenant_id IS NULL AND p.user_id IS NULL
    UNION ALL
    SELECT p.id, p.id, d.key, d.place, d.start, p.tenant_id, p.user_id, ${CHANGE}
      FROM ${declared} d JOIN core_platform_setting p ON p.key = d.key AND (p.tenant_id IS NOT NULL OR p.user_id IS NOT NULL))`
}

// Each with the names of whom it is for, folded once here: D1 limits how deep an expression goes.
const named = (settings: readonly DeclaredSetting[]) =>
  sql`(SELECT r.*, c.name AS company_name, u.name AS person_name, u.email AS person_email,
      coalesce(nullif(s.name, ''), s.email) AS changed_by_name,
      CASE WHEN r.changed_at IS NULL THEN CAST(r.start AS TEXT) ELSE r.value END AS figure,
      CASE WHEN r.tenant_id IS NULL AND r.user_id IS NULL THEN 'all' WHEN r.user_id IS NULL THEN 'company' WHEN r.tenant_id IS NULL THEN 'person' ELSE 'member' END AS audience,
      ${foldedColumn(sql`coalesce(c.name, '')`)} AS company_folded,
      ${foldedColumn(sql`coalesce(nullif(u.name, ''), u.email, '')`)} AS person_folded
    FROM ${rowsOf(settings)} r
      LEFT JOIN core_company c ON c.id = r.tenant_id
      LEFT JOIN core_user u ON u.id = r.user_id
      LEFT JOIN core_user s ON s.id = r.changed_by) n`

// The general one before the exceptions, and those by name.
const who = sql`CASE n.audience WHEN 'all' THEN '0' ELSE '1' || n.person_folded || ' ' || n.company_folded END`

// Why it was last changed: its entry of the history was written with the very date of the change.
const reason = sql<string | null>`CASE WHEN n.tenant_id IS NULL THEN
    (SELECT e.reason FROM core_audit_event_staff e WHERE e.target_id = coalesce(n.user_id, n.key) AND e.created_at = n.changed_at AND json_extract(e.changes, '$[0].field') = n.key LIMIT 1)
  ELSE
    (SELECT e.reason FROM core_audit_event_support e WHERE e.tenant_id = n.tenant_id AND e.created_at = n.changed_at AND e.target_id = coalesce(n.user_id, n.tenant_id) AND json_extract(e.changes, '$[0].field') = n.key LIMIT 1)
  END`

const COLUMNS = {
  id: sql<string>`n.id`.as('setting_id'),
  rowId: sql<string | null>`n.row_id`.as('setting_row_id'),
  key: sql<string>`n.key`.as('setting_key'),
  tenantId: sql<string | null>`n.tenant_id`.as('company_id'),
  companyName: sql<string | null>`n.company_name`.as('company_name'),
  userId: sql<string | null>`n.user_id`.as('person_id'),
  personName: sql<string | null>`n.person_name`.as('person_name'),
  personEmail: sql<string | null>`n.person_email`.as('person_email'),
  value: sql<string | null>`n.figure`.as('figure'),
  version: sql<number>`n.version`.as('setting_version'),
  changedAt: sql<string | null>`n.changed_at`.as('changed_at'),
  changedBy: sql<string | null>`n.changed_by_name`.as('changed_by_name'),
  reason: reason.as('change_reason'),
}

const among = (column: SQL, values: readonly string[] = []) =>
  values.length > 0
    ? sql`${column} IN (SELECT value FROM json_each(${JSON.stringify(values)}))`
    : undefined

// The platform's settings as worKampo's team sees them, with the figure in force. Only DB_GLOBAL is read.
export function settingsListRepo(
  env: { DB_GLOBAL: D1Database },
  settings: readonly DeclaredSetting[],
) {
  const db = globalDb(env)
  const all = named(settings)

  return {
    // An exception by its id, and a general one by its key, which is there though nobody changed it.
    find: (id: string) => db.select(COLUMNS).from(all).where(sql`n.id = ${id}`).get(),

    // The general ones and the exceptions of this very company or person: not those of a person in a company.
    reaching: ({ tenantId, userId }: { tenantId: string | null; userId: string | null }) =>
      db
        .select(COLUMNS)
        .from(all)
        .where(sql`n.audience = 'all' OR (n.tenant_id IS ${tenantId} AND n.user_id IS ${userId})`)
        .orderBy(sql`n.place`),

    // `names`: what each setting is called, which the database does not have, to find it by them too.
    page: async (
      query: ListQuery,
      { names }: { names: readonly { key: string; names: readonly string[] }[] },
    ) => {
      const q = foldedText(query.q)
      const keys = names
        .filter((setting) => setting.names.some((name) => foldedText(name).includes(q)))
        .map(({ key }) => key)
      const asked = and(
        among(sql`n.key`, query.filters.key),
        among(sql`n.audience`, query.filters.for),
        among(sql`n.tenant_id`, query.filters.company),
        q === ''
          ? undefined
          : sql`(${listSearch(sql`n.company_folded`, q)} OR ${listSearch(sql`n.person_folded`, q)} OR ${listSearch(sql`coalesce(n.person_email, '')`, q)} OR ${among(sql`n.key`, keys) ?? sql`0`})`,
      )
      const counted = (column: SQL) =>
        db
          .select({
            value: sql<string>`${column}`.as('value'),
            count: sql<number>`count(*)`.as('count'),
          })
          .from(all)
          .groupBy(column)
      const [rows, [total], byKey, byAudience, inCompany] = await db.batch([
        db
          .select(COLUMNS)
          .from(all)
          .where(asked)
          .orderBy(
            ...listOrderBy(query.sort, {
              columns: {
                name: { column: sql`printf('%03d', n.place) || ${who}` },
                who: { column: who },
                // No limit is more than any figure.
                value: { column: sql`coalesce(CAST(n.figure AS INTEGER), 1e9)` },
                changed: { column: sql`n.changed_at` },
              },
              id: sql`n.id`,
            }),
          )
          .limit(query.pageSize)
          .offset((query.page - 1) * query.pageSize),
        db
          .select({ total: sql<number>`count(*)`.as('total') })
          .from(all)
          .where(asked),
        counted(sql`n.key`),
        counted(sql`n.audience`),
        db
          .select({
            value: sql<string>`n.tenant_id`.as('value'),
            name: sql<string>`n.company_name`.as('name'),
            count: sql<number>`count(*)`.as('count'),
          })
          .from(all)
          .where(sql`n.tenant_id IS NOT NULL`)
          .groupBy(sql`n.tenant_id`)
          .orderBy(sql`n.company_folded`, sql`n.tenant_id`),
      ])

      return { rows, total: total?.total ?? 0, byKey, byAudience, inCompany }
    },
  }
}
