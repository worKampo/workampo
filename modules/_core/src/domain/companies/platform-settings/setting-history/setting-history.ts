import type { AuditChange } from '#domain/_shared/audit-entry/audit-entry'

// What the history keeps of a setting the team changed (ADR-0109). These actions are not among those a module declares
// for a company's history: the company never sees them.
export const SETTING_ACTIONS = {
  created: 'core.settings.exception_created',
  changed: 'core.settings.changed',
  removed: 'core.settings.exception_removed',
  kept: 'core.settings.request_declined',
} as const

type Kind = keyof typeof SETTING_ACTIONS

// A figure, or null for no limit.
type Figure = number | null

// What was done. An exception created had no figure before, and one removed is left with none. Kept: they asked for more
// and it was left as it is.
export type SettingStep =
  | { kind: 'created'; after: Figure }
  | { kind: 'changed'; before: Figure; after: Figure }
  | { kind: 'removed'; before: Figure }
  | { kind: 'kept'; asked: number; max: Figure }

// The history says null when there is nothing, so no limit is a word.
const NO_LIMIT = 'none'

const textOf = (figure: Figure) => (figure === null ? NO_LIMIT : String(figure))

// From what they asked for to what it is left at.
const figuresOf = (step: SettingStep) =>
  step.kind === 'kept'
    ? { before: textOf(step.asked), after: textOf(step.max) }
    : {
        before: 'before' in step ? textOf(step.before) : null,
        after: 'after' in step ? textOf(step.after) : null,
      }

export const stepChanges = (key: string, step: SettingStep): AuditChange[] => [
  { field: key, type: 'text', ...figuresOf(step) },
]

const figureOf = (text: string | null | undefined): Figure =>
  text === NO_LIMIT || text === null || text === undefined ? null : Number(text)

type Written = { action: string; changes: readonly AuditChange[] }

// An entry as it was written, back to what was done.
export function stepOf({ action, changes }: Written): SettingStep {
  const [change] = changes
  const before = figureOf(change?.before)
  const after = figureOf(change?.after)
  const kind = (Object.keys(SETTING_ACTIONS) as Kind[]).find(
    (known) => SETTING_ACTIONS[known] === action,
  )
  if (kind === 'created') return { kind, after }
  if (kind === 'changed') return { kind, before, after }
  if (kind === 'removed') return { kind, before }
  if (kind === 'kept') return { kind, asked: before ?? 0, max: after }

  throw new Error(`The action "${action}" is not one of a setting`)
}

// Which setting an entry is about and what was done with it; null when it is about something else.
export function settingIn(entry: Written): { key: string; step: SettingStep } | null {
  const key = entry.changes[0]?.field
  const isSetting = Object.values<string>(SETTING_ACTIONS).includes(entry.action)

  return isSetting && key !== undefined ? { key, step: stepOf(entry) } : null
}
