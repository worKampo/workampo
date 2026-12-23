import { z } from 'zod'

// What an entry of the company history holds (ADR-0098). Ids only: a person is always their user id, never a member
// id, a name or an email.

// One field that changed. `type` says what its values are, so each shows as in its own screen: a person is
// their user id, a unit its id, a role its key and a status its value. Null: there was none, or none is left.
const auditChange = z.strictObject({
  field: z.string().min(1),
  type: z.enum(['text', 'unit', 'person', 'role', 'status']),
  before: z.string().nullable(),
  after: z.string().nullable(),
})

// A person whose access the change gave or took away, with the role it gave them.
const auditConsequence = z.strictObject({
  userId: z.string().min(1),
  effect: z.enum(['gains', 'loses']),
  roleKey: z.string().min(1),
})

export const auditChanges = z.array(auditChange)
export const auditConsequences = z.array(auditConsequence)

export type AuditChange = z.infer<typeof auditChange>
export type AuditConsequence = z.infer<typeof auditConsequence>
