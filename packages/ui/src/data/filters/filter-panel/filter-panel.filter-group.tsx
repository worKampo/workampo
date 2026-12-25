import { type ReactNode, useId, useState } from 'react'
import { plain } from '../../../_shared/plain'
import { Checkbox } from '../../../forms/forms'
import { EMPTY_RANGE } from '../../config/_shared/filter-sets'
import type { ListFilterGroup, ListFilterOption } from '../../config/_shared/list-config'
import { DataIcons } from '../../data-icons'
import type { DataListLabels } from '../../data-list/data-list.types'
import {
  chosenOf,
  type Draft,
  hasSearch,
  isRange,
  optionLabel,
  withValue,
} from './filter-panel.filter-model'
import { RangeFields } from './filter-panel.range-fields'

const PICK =
  'flex min-h-8 cursor-pointer items-center gap-2 rounded-lg px-1 text-body hover:bg-text/7 pointer-coarse:min-h-11'

// How far in a unit goes, a step for each one above it.
const STEP_PX = 16

// One filter's options: checkboxes, or radios in a group of one choice; a search over 6 options and a box that scrolls.
export function FilterGroup<Row>({
  group,
  draft,
  ofView = [],
  round = 0,
  onDraft,
  counts,
  labels,
  title,
}: {
  group: ListFilterGroup<Row>
  draft: Draft
  // What the current view chooses here: those options say so while they stay chosen.
  ofView?: string[] | undefined
  // How many times the draft went back to the view's: the fields of a range, which keep what is typed, start again.
  round?: number
  onDraft: (next: Draft) => void
  counts?: Record<string, Record<string, number>> | undefined
  labels: DataListLabels
  title?: boolean
}) {
  const id = useId()
  const [query, setQuery] = useState('')
  // What was chosen when it opened, or came back with the view's filters, and is no option goes first: unchecked, it stays to be checked again.
  const [unlisted, setUnlisted] = useState(() => unlistedOf(group, draft))
  const added = unlistedOf(group, draft).filter((value) => !unlisted.includes(value))
  if (added.length > 0) setUnlisted([...unlisted, ...added])
  const needle = plain(query.trim())
  // The options may arrive with the group open, and bring one of those.
  const missing = unlisted
    .filter((value) => !isOption(group, value))
    .map((value) => ({ value, label: optionLabel(group, value) }))
  const options: ListFilterOption[] = [...missing, ...group.options].filter((option) =>
    plain(option.label).includes(needle),
  )
  const chosen = chosenOf(group, draft)
  const full = group.max !== undefined && chosen.length >= group.max.values
  const radio = group.single !== undefined
  const picked = radio ? (draft[group.id]?.[0] ?? group.single?.def) : undefined
  const inRange = isRange(group, draft)
  const pick = (value: string, on: boolean) => onDraft(withValue({ group, draft, value, on }))

  return (
    <fieldset aria-label={group.label} className="m-0 flex min-w-0 flex-col gap-1 border-0 p-0">
      {title && <span className="px-1 text-xs font-semibold text-text">{group.label}</span>}
      {hasSearch(group) && (
        <div className="relative flex items-center">
          <span className="pointer-events-none absolute start-2.5 text-text-3">
            {DataIcons.search}
          </span>
          <input
            type="search"
            aria-label={labels.searchOptions(group.label)}
            placeholder={group.search}
            value={query}
            autoComplete="off"
            onChange={(event) => setQuery(event.target.value)}
            className="h-9 w-full rounded-lg border border-field-line bg-surface ps-8 pe-2 text-body text-text hover:border-field-hover-border focus:border-ui focus:shadow-(--shadow-field-focus) focus:outline-hidden pointer-coarse:h-11 pointer-coarse:text-base"
          />
        </div>
      )}
      <div className="flex max-h-(--filter-options-max) flex-col overflow-y-auto">
        {options.map((option) => {
          const count = counts?.[group.id]?.[option.value]
          const on = radio ? picked === option.value : chosen.includes(option.value)

          return (
            // biome-ignore lint/a11y/noLabelWithoutControl: the checkbox is this package's own input.
            <label
              key={option.value}
              className={PICK}
              {...(option.depth &&
                !needle && { style: { paddingInlineStart: 4 + option.depth * STEP_PX } })}
            >
              {radio ? (
                <Radio group={group.id} checked={on} onPick={() => pick(option.value, true)} />
              ) : (
                <Checkbox
                  checked={on}
                  disabled={full && !on}
                  onCheckedChange={(on) => pick(option.value, on)}
                  aria-describedby={option.under && !needle ? `${id}-${option.value}` : undefined}
                />
              )}
              {option.avatar}
              {option.badge ?? (
                <Name under={needle ? option.under : undefined}>{option.label}</Name>
              )}
              {/* What is above it, for who hears the options and does not see the indent. */}
              {option.under && !needle && (
                <span id={`${id}-${option.value}`} hidden>
                  {option.under}
                </span>
              )}
              {on && ofView.includes(option.value) && (
                <span className="shrink-0 text-xs text-text-2">{labels.fromView}</span>
              )}
              {count !== undefined && (
                <span className="ms-auto text-text-2 tabular-nums">{count}</span>
              )}
            </label>
          )
        })}
        {group.range && !needle && (
          // biome-ignore lint/a11y/noLabelWithoutControl: the radio is the one below.
          <label className={PICK}>
            <Radio group={group.id} checked={inRange} onPick={() => pick(EMPTY_RANGE, true)} />
            <Name>{group.range.label}</Name>
          </label>
        )}
      </div>
      {/* There while empty too, or a screen reader would not say what arrives. */}
      <p role="status" className="m-0 px-1 text-xs text-text-2 empty:sr-only">
        {full && group.max?.text}
      </p>
      {group.range && inRange && (
        <RangeFields
          key={round}
          texts={group.range}
          value={picked ?? EMPTY_RANGE}
          onChange={(value) => pick(value, true)}
        />
      )}
    </fieldset>
  )
}

const isOption = <Row,>(group: ListFilterGroup<Row>, value: string) =>
  group.options.some((option) => option.value === value)

const unlistedOf = <Row,>(group: ListFilterGroup<Row>, draft: Draft): string[] =>
  group.single ? [] : chosenOf(group, draft).filter((value) => !isOption(group, value))

// What people wrote, in any direction. `under` is what is above it, for two with the same name.
function Name({ children, under }: { children: ReactNode; under?: string | undefined }) {
  return (
    <span className="flex min-w-0 flex-col">
      <bdi>{children}</bdi>
      {under && <bdi className="truncate text-xs text-text-2">{under}</bdi>}
    </span>
  )
}

function Radio({
  group,
  checked,
  onPick,
}: {
  group: string
  checked: boolean
  onPick: () => void
}) {
  return (
    <input
      type="radio"
      name={group}
      checked={checked}
      onChange={onPick}
      className="size-4 shrink-0 cursor-pointer appearance-none rounded-full border border-field-border bg-field-bg checked:border-4 checked:border-ui checked:bg-on-ui focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui"
    />
  )
}
