// A module's actions (ADR-0072, ADR-0079): each with an immutable key that starts with the module's id, and the
// reach of an assignment that grants it.
//
// - `company`: the company itself; only an assignment on the root grants it.
// - `unit-and-inside`: the unit and everything inside it; an assignment on the unit or above.
// - `inside-only`: only what the unit holds inside; an assignment strictly above. So an administrator of a
//   branch manages the units inside it, never their own unit (#73).
export type ActionScope = 'company' | 'unit-and-inside' | 'inside-only'

export type ActionKey<M extends string = string> = `${M}.${string}.${string}`

export type Action<K extends string = ActionKey> = { readonly key: K; readonly scope: ActionScope }

// Declares a module's actions, each keyed by its key: a key without the module's id in front does not compile, also
// when the map was built beforehand (each key of its type is checked, not only those of a literal).
export function defineActions<
  const M extends string,
  const T extends { [Key in keyof T]: Key extends ActionKey<M> ? ActionScope : never },
>(_moduleId: M, actions: T): { readonly [Key in keyof T & string]: Action<Key> } {
  const entries = Object.entries<ActionScope>(actions).map(([key, scope]) => [key, { key, scope }])
  return Object.fromEntries(entries)
}
