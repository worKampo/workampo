import { z } from 'zod'

// The company history (ADR-0097 point 6.6, ADR-0098): the events a module can write and the shape of what an
// entry holds. Ids only: a person is always their user id, never a member id, a name or an email.

// What an entry is about: `target_id` is the company's id, the unit's, or the person's user id for a member.
type AuditTarget = 'company' | 'unit' | 'member'

type AuditEventKey<M extends string = string> = `${M}.${string}.${string}`

// `textKey` names the event in the module's own texts, as the history shows it.
type AuditEventText = { readonly target: AuditTarget; readonly textKey: `${string}:${string}` }

export type AuditEvent = AuditEventText & { readonly key: AuditEventKey }

// Declares the events a module can write, each `<module>.<resource>.<event>`: a key without the module's id in
// front does not compile, also when the map was built beforehand, and one that got past the types throws here.
export function defineAuditEvents<
  const M extends string,
  const T extends { [Key in keyof T]: Key extends AuditEventKey<M> ? AuditEventText : never },
>(
  moduleId: M,
  events: T,
): { readonly [Key in keyof T & string]: AuditEvent & { readonly key: Key } } {
  const entries = Object.entries<AuditEventText>(events).map(([key, event]) => {
    if (!key.startsWith(`${moduleId}.`) || key.split('.').length !== 3)
      throw new Error(`"${key}" is not an event of the module "${moduleId}"`)

    return [key, { key, ...event }]
  })

  return Object.fromEntries(entries)
}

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
