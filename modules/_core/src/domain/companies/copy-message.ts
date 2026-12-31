import { z } from 'zod'

// What the copy queue carries (ADR-0096): the new value and the date of its change, so the consumer
// never reads it back from DB_GLOBAL and writes only when that date is newer than the copy's.
// A body may hold personal data: it is never logged nor sent to error tracking.

const id = z.string().min(1)
// The source row's updated_at; compared as text with the copy's date, like every stored ISO date.
const changedAt = z.string().min(1)

const personCopySchema = z.object({
  kind: z.literal('person'),
  shardId: id,
  userId: id,
  name: z.string().nullable(),
  email: z.string().min(1),
  avatarKey: z.string().nullable(),
  altKey: z.string().nullable(),
  changedAt,
})

// A change of name that the company's history has to tell. The name is in DB_GLOBAL and the history in the shard, so the
// entry travels with the copy, already with its id: a repeated message never writes it twice.
const companyRenameSchema = z.object({
  entryId: id,
  before: z.string(),
  userId: id,
  requestId: id,
})

const companyCopySchema = z.object({
  kind: z.literal('company'),
  shardId: id,
  tenantId: id,
  name: z.string().min(1),
  logoKey: z.string().nullable(),
  changedAt,
  renamed: companyRenameSchema.optional(),
})

const copyMessageSchema = z.discriminatedUnion('kind', [personCopySchema, companyCopySchema])

export type PersonCopy = z.infer<typeof personCopySchema>
export type CompanyCopy = z.infer<typeof companyCopySchema>
export type CompanyRename = z.infer<typeof companyRenameSchema>
export type CopyMessage = z.infer<typeof copyMessageSchema>

// Throws on a body that is not a copy message; the error names no value of the body.
export function parseCopyMessage(body: unknown): CopyMessage {
  const parsed = copyMessageSchema.safeParse(body)
  if (!parsed.success) throw new Error('not a copy message')

  return parsed.data
}
