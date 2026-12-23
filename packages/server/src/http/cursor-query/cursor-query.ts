import { type CursorQuery, parseCursorQuery } from '@workampo/protocol/cursor-query'
import type { ListSpec } from '@workampo/protocol/list-query'
import { z } from 'zod'

// The last row a client has seen: its instant, and its id to tell it from the others of the same instant.
export type CursorPosition = { at: string; id: string }

// With the start of the period being read: one that depends on the day, such as the last 30 days, must not move
// between two pages.
export type ListCursor = CursorPosition & { since: string }

export type PositionQuery = Omit<CursorQuery, 'cursor'> & { cursor: ListCursor | null }

const instant = z.string().refine((at) => isInstant(at))

const position = z.tuple([
  instant,
  z
    .string()
    .min(1)
    .max(64)
    .regex(/^[\x21-\x7e]+$/),
  instant,
])

// The one way the API writes an instant, so two of them compare as text.
function isInstant(value: string): boolean {
  const date = new Date(value)
  return !Number.isNaN(date.getTime()) && date.toISOString() === value
}

// Not signed: it only says where to go on, and every query filters by company on its own.
export function encodeCursor({ at, id, since }: ListCursor): string {
  return btoa(JSON.stringify([at, id, since]))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '')
}

function decodeCursor(cursor: string): ListCursor | null {
  try {
    const parsed = position.safeParse(
      JSON.parse(atob(cursor.replaceAll('-', '+').replaceAll('_', '/'))),
    )
    return parsed.success ? { at: parsed.data[0], id: parsed.data[1], since: parsed.data[2] } : null
  } catch {
    return null
  }
}

// The input stays a record of strings, as in `listQuerySchema`.
export function cursorQuerySchema(spec: ListSpec) {
  return z
    .record(z.string(), z.union([z.string(), z.array(z.string())]))
    .transform((raw, context): PositionQuery => {
      const parsed = parseCursorQuery(spec, raw)
      const cursor = parsed.ok && parsed.query.cursor ? decodeCursor(parsed.query.cursor) : null
      if (parsed.ok && (cursor || !parsed.query.cursor)) return { ...parsed.query, cursor }

      context.addIssue({
        code: 'custom',
        path: [parsed.ok ? 'cursor' : parsed.field],
        message: 'invalid',
      })
      return z.NEVER
    })
}
