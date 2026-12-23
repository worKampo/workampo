// The contract of the API's lists by cursor: no page number and no total, only what comes after the last row seen.
// Everything else (`pageSize`, `sort`, `f.<group>`) is the numbered list's.

import { type ListSpec, parseListQuery, type RawListQuery } from './list-query'

// `cursor` is opaque to the client: it sends back the `nextCursor` it got, and null is the first page.
export type CursorQuery = {
  pageSize: number
  sort: string
  filters: Record<string, string[]>
  cursor: string | null
}

// `nextCursor` is null when no row is left.
export type CursorPage<Item> = { items: Item[]; nextCursor: string | null }

export type ParsedCursorQuery = { ok: true; query: CursorQuery } | { ok: false; field: string }

export function parseCursorQuery(spec: ListSpec, raw: RawListQuery): ParsedCursorQuery {
  if (raw.page !== undefined) return { ok: false, field: 'page' }
  if (Array.isArray(raw.cursor)) return { ok: false, field: 'cursor' }

  const parsed = parseListQuery(spec, raw)
  if (!parsed.ok) return parsed

  const { pageSize, sort, filters } = parsed.query
  return { ok: true, query: { pageSize, sort, filters, cursor: raw.cursor || null } }
}
