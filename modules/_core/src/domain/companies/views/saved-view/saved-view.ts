import { z } from 'zod'
import { parsePersonText } from '../../../_shared/person-text/person-text'

export const VIEW_NAME_MAX = 40

// The tables whose views a person can save: a new one adds its key here.
export const VIEW_TABLES = ['core.units', 'core.history', 'core.members'] as const
export type ViewTable = (typeof VIEW_TABLES)[number]

// The id of a view, saved or predefined (those live in the screen's code).
export const viewKeySchema = z.string().min(1).max(64)

const STATE_JSON_MAX = 16_384
const key = z.string().min(1).max(64)

// All that a table's controls set, as the person saved it. Only its shape and size are checked: which filters, columns
// and values the table still has is known by the screen, which leaves out the ones that are gone.
export const viewStateSchema = z
  .strictObject({
    q: z.string().max(200),
    sort: z.string().max(64),
    pageSize: z.union([z.literal(25), z.literal(50), z.literal(100)]),
    hidden: z.array(key).max(50),
    f: z.record(key, z.array(z.string().max(200)).max(100)),
  })
  .refine((state) => JSON.stringify(state).length <= STATE_JSON_MAX)

export type ViewState = z.infer<typeof viewStateSchema>

export const parseViewName = (text: string) => parsePersonText(text, VIEW_NAME_MAX)
