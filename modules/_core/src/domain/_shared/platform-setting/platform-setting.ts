// The platform's settings (ADR-0109): figures worKampo may change without a deploy. Each is declared here, in the code of
// the module that owns it; the database keeps only what somebody changed.

// Who can have a figure of their own: a company, a person, or a person in one company.
export type SettingScope = 'company' | 'person' | 'member'

type SettingKey<M extends string = string> = `${M}.${string}`

type LimitDeclaration = {
  // The figure while nobody changed it, and the ones it may be changed to. No limit is always one more choice.
  readonly start: number
  readonly min: number
  readonly max: number
  readonly exceptions: readonly SettingScope[]
}

export type LimitSetting = LimitDeclaration & { readonly key: SettingKey }

// Declares a module's limits, each keyed by its key: one without the module's id in front does not compile.
export function defineLimits<
  const M extends string,
  const T extends { [Key in keyof T]: Key extends SettingKey<M> ? LimitDeclaration : never },
>(_moduleId: M, limits: T): { readonly [Key in keyof T & string]: LimitSetting } {
  const entries = Object.entries<LimitDeclaration>(limits).map(([key, limit]) => [
    key,
    { key, ...limit },
  ])

  return Object.fromEntries(entries)
}

// What somebody changed: for everyone (neither company nor person) or for whom it names. A null value is no limit.
export type SettingChange = {
  tenantId: string | null
  userId: string | null
  value: string | null
}

// Whether a limit may be changed to it: no limit, or a whole figure within its range.
export const isLimitValue = ({ min, max }: LimitSetting, value: number | null): boolean =>
  value === null || (Number.isInteger(value) && value >= min && value <= max)

const closeness = ({ tenantId, userId }: SettingChange) =>
  Number(tenantId !== null) + Number(userId !== null)

// The limit that applies, null when there is none. `changes` are only those that reach whoever it is asked for: the
// closest wins, and without any, the figure in the code.
export function limitFrom(setting: LimitSetting, changes: readonly SettingChange[]): number | null {
  const [closest] = [...changes].sort((a, b) => closeness(b) - closeness(a))
  if (!closest) return setting.start
  if (closest.value === null) return null
  const value = Number(closest.value)
  if (!Number.isInteger(value)) throw new Error(`The value of "${setting.key}" is no figure`)

  return value
}

// How much there is of what a limit counts, and the limit.
export type Usage = { used: number; max: number | null }

// From this part of a limit on, it is near.
const NEAR = 0.8

export type UsageLevel = 'ok' | 'near' | 'full'

// How close what there is comes to its limit.
export function levelOf({ used, max }: Usage): UsageLevel {
  if (max === null || used < max * NEAR) return 'ok'

  return used < max ? 'near' : 'full'
}

// How many more fit: none when there are more than allowed, which stay. Null is no limit.
export const roomIn = ({ used, max }: Usage): number | null =>
  max === null ? null : Math.max(0, max - used)

export function fits(usage: Usage, adding = 1): boolean {
  const room = roomIn(usage)

  return room === null || adding <= room
}
