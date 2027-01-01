import { z } from 'zod'

// What a PATCH says of the row it was made on: the `version` its GET brought. Without it, the last one wins.
export const rowVersion = z.int().positive().optional()

// The change was made on a row that has changed since.
export const isStale = (row: { version: number }, version: number | undefined) =>
  version !== undefined && version !== row.version
