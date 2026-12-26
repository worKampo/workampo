// The events a module can write in the company history (ADR-0097 point 6.6). A module.ts is loaded by the web too, so
// this file takes no library: the shape of what an entry holds, checked with Zod, is in audit-entry.ts.

// What an entry is about: `target_id` is the company's id, the unit's, or the person's user id for a member; for
// someone only invited, their invitation's id.
type AuditTarget = 'company' | 'unit' | 'member'

type AuditEventKey<M extends string = string> = `${M}.${string}.${string}`

type TextKey = `${string}:${string}`

// How a change of this kind is undone (ADR-0098): from the toast that says it was saved and from the history, only
// from the toast, or not at all, and then why. `textKey` names the entry the undo leaves («Deshizo el cambio de nombre»).
export type AuditUndo =
  | { readonly from: 'toast-and-history' | 'toast'; readonly textKey: TextKey }
  | { readonly from: 'nowhere'; readonly because: string }

// `textKey` names the event in the module's own texts, as the history shows it. `undo` has no default: whoever adds
// an event decides it.
type AuditEventText = {
  readonly target: AuditTarget
  readonly textKey: TextKey
  readonly undo: AuditUndo
}

export type AuditEvent = AuditEventText & { readonly key: AuditEventKey }

// The keys of the events that can be undone, so what undoes them cannot leave one out.
export type UndoableKey<Events> = {
  [Key in keyof Events]: Events[Key] extends { readonly undo: { readonly from: 'nowhere' } }
    ? never
    : Key
}[keyof Events]

// Declares the events a module can write, each `<module>.<resource>.<event>`: a key without the module's id in
// front does not compile, also when the map was built beforehand, and one that got past the types throws here.
export function defineAuditEvents<
  const M extends string,
  const T extends { [Key in keyof T]: Key extends AuditEventKey<M> ? AuditEventText : never },
>(
  moduleId: M,
  events: T,
): { readonly [Key in keyof T & string]: AuditEvent & T[Key] & { readonly key: Key } } {
  const entries = Object.entries<AuditEventText>(events).map(([key, event]) => {
    if (!key.startsWith(`${moduleId}.`) || key.split('.').length !== 3)
      throw new Error(`"${key}" is not an event of the module "${moduleId}"`)

    return [key, { key, ...event }]
  })

  return Object.fromEntries(entries)
}
